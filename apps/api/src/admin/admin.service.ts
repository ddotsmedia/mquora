import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ContentStatus, ModerationAction, Prisma, ReportStatus, UserRole } from '@prisma/client';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import Redis from 'ioredis';
import { isBanned } from '../shared/ban';
import { REFERRAL_CAP, REFERRAL_REPUTATION } from '../shared/referrals';
import { pingIndexNow } from '../shared/indexnow';
import { sharedPrisma } from '../shared/prisma';
import { noticeUser } from '../shared/user-notice';
import { isAdminRole, isSuperAdminRole, STAFF_ROLES } from '../shared/roles';
import { SETTINGS, getSetting, saveSetting, settingDef } from '../shared/settings';
import { REREGISTER_AFTER_DAYS } from '../shared/registration';

export interface Actor {
  id: string;
  role: UserRole | string;
}

const DAY = 86_400_000;

@Injectable()
export class AdminService {
  private prisma = sharedPrisma;
  private redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

  constructor(
    @InjectQueue('generate-embedding') private embeddingQueue: Queue,
    @InjectQueue('duplicate-detection') private duplicateQueue: Queue,
    @InjectQueue('answer-quality') private qualityQueue: Queue,
    @InjectQueue('compute-trending') private trendingQueue: Queue,
    @InjectQueue('build-feed') private feedQueue: Queue,
  ) {}

  // ---------- helpers ----------

  private async audit(actorId: string, action: string, targetType: string, targetId: string, metadata: Record<string, unknown> = {}) {
    await this.prisma.auditLog.create({
      data: { actorId, action, targetType, targetId, metadata: metadata as Prisma.InputJsonValue },
    });
  }

  private requireAdmin(actor: Actor) {
    if (!isAdminRole(actor.role)) throw new ForbiddenException('Only admins can do this');
  }

  private requireSuperAdmin(actor: Actor, message = 'Only super admins can change roles') {
    if (!isSuperAdminRole(actor.role)) throw new ForbiddenException(message);
  }

  private async loadUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, deletedAt: true, bannedAt: true, bannedUntil: true },
    });
    if (!user || user.deletedAt) throw new NotFoundException('User not found');
    return user;
  }

  // Moderators may act on regular users only; admins may act on anyone except themselves.
  private assertCanModerate(actor: Actor, target: { id: string; role: UserRole }) {
    if (actor.id === target.id) throw new BadRequestException('You cannot do this to your own account');
    if (!isAdminRole(actor.role) && (STAFF_ROLES as readonly string[]).includes(target.role)) {
      throw new ForbiddenException('Only admins can act on staff accounts');
    }
  }

  private userStatus(u: { bannedAt: Date | null; bannedUntil: Date | null }) {
    if (!u.bannedAt) return 'ACTIVE';
    return isBanned(u) ? (u.bannedUntil ? 'TEMP_BAN' : 'PERMANENT_BAN') : 'ACTIVE';
  }

  private paging(page = 1, limit = 20) {
    return { skip: (page - 1) * limit, take: limit };
  }

  // ---------- dashboard ----------

  async getStats() {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [totalUsers, usersToday, bannedUsers, totalPosts, postsToday, removedPosts, pendingReports, underReviewReports, resolvedReports, topCommunities] =
      await Promise.all([
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.user.count({ where: { createdAt: { gte: today } } }),
        this.prisma.user.count({ where: { bannedAt: { not: null }, OR: [{ bannedUntil: null }, { bannedUntil: { gt: new Date() } }] } }),
        this.prisma.post.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
        this.prisma.post.count({ where: { createdAt: { gte: today }, status: 'PUBLISHED' } }),
        this.prisma.post.count({ where: { status: 'REMOVED' } }),
        this.prisma.report.count({ where: { status: 'PENDING' } }),
        this.prisma.report.count({ where: { status: 'UNDER_REVIEW' } }),
        this.prisma.report.count({ where: { status: 'RESOLVED' } }),
        this.prisma.community.findMany({
          where: { deletedAt: null },
          select: { slug: true, name: true, memberCount: true, postCount: true },
          orderBy: { postCount: 'desc' },
          take: 5,
        }),
      ]);

    return {
      users: { total: totalUsers, today: usersToday, banned: bannedUsers },
      posts: { total: totalPosts, today: postsToday, removed: removedPosts },
      reports: { pending: pendingReports, underReview: underReviewReports, resolved: resolvedReports },
      topCommunities,
    };
  }

  // Daily counts for the last N days (UTC). Used by the dashboard and analytics charts.
  async getTimeseries(days = 30) {
    const n = Math.min(Math.max(days, 7), 90);
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (n - 1));

    const [users, posts, answers, sessions] = await Promise.all([
      this.prisma.user.findMany({ where: { createdAt: { gte: start } }, select: { createdAt: true } }),
      this.prisma.post.findMany({ where: { createdAt: { gte: start }, status: { not: 'DELETED' } }, select: { createdAt: true } }),
      this.prisma.answer.findMany({ where: { createdAt: { gte: start } }, select: { createdAt: true } }),
      this.prisma.session.findMany({ where: { createdAt: { gte: start } }, select: { createdAt: true } }),
    ]);

    type Point = { date: string; users: number; posts: number; answers: number; logins: number };
    const buckets = new Map<string, Point>();
    for (let i = 0; i < n; i++) {
      const d = new Date(start.getTime() + i * DAY);
      const key = d.toISOString().slice(0, 10);
      buckets.set(key, { date: key, users: 0, posts: 0, answers: 0, logins: 0 });
    }
    const tally = (rows: { createdAt: Date }[], field: Exclude<keyof Point, 'date'>) => {
      for (const r of rows) {
        const b = buckets.get(r.createdAt.toISOString().slice(0, 10));
        if (b) b[field]++;
      }
    };
    tally(users, 'users');
    tally(posts, 'posts');
    tally(answers, 'answers');
    tally(sessions, 'logins');

    return { days: [...buckets.values()] };
  }

  // ---------- saved views and shift notes (stored in SystemSetting as JSON) ----------

  private async readJsonList<T>(key: string): Promise<T[]> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key }, select: { value: true } });
    return Array.isArray(row?.value) ? (row!.value as unknown as T[]) : [];
  }

  private async writeJsonList(key: string, list: unknown[]) {
    const value = list as unknown as Prisma.InputJsonValue;
    await this.prisma.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  async getSavedViews(actor: Actor) {
    return { data: await this.readJsonList<{ id: string; name: string; href: string }>(`adminviews:${actor.id}`) };
  }

  async saveView(actor: Actor, dto: { name: string; href: string }) {
    const key = `adminviews:${actor.id}`;
    const list = await this.readJsonList<{ id: string; name: string; href: string }>(key);
    if (list.length >= 20) throw new BadRequestException('You can keep up to 20 saved views');
    if (dto.href.startsWith('//') || dto.href.includes('://')) throw new BadRequestException('Invalid link');
    const entry = { id: `v_${Date.now().toString(36)}`, name: dto.name.trim().slice(0, 40), href: dto.href };
    await this.writeJsonList(key, [...list.filter((v) => v.href !== dto.href), entry]);
    return entry;
  }

  async deleteView(actor: Actor, id: string) {
    const key = `adminviews:${actor.id}`;
    const list = await this.readJsonList<{ id: string }>(key);
    await this.writeJsonList(key, list.filter((v) => v.id !== id));
    return { ok: true };
  }

  async getStaffNotes() {
    const list = await this.readJsonList<{ id: string; text: string; author: string; done: boolean; createdAt: string }>('adminnotes');
    return { data: [...list].sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt)) };
  }

  async addStaffNote(actor: Actor, text: string) {
    const user = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { username: true } });
    const list = await this.readJsonList<{ id: string; done: boolean }>('adminnotes');
    if (list.length >= 100) throw new BadRequestException('Too many notes. Delete finished ones first.');
    const note = { id: `n_${Date.now().toString(36)}`, text: text.trim(), author: user?.username ?? 'staff', done: false, createdAt: new Date().toISOString() };
    await this.writeJsonList('adminnotes', [...list, note]);
    return note;
  }

  async toggleStaffNote(id: string) {
    const list = await this.readJsonList<{ id: string; done: boolean }>('adminnotes');
    if (!list.some((n) => n.id === id)) throw new NotFoundException('Note not found');
    await this.writeJsonList('adminnotes', list.map((n) => (n.id === id ? { ...n, done: !n.done } : n)));
    return { ok: true };
  }

  async deleteStaffNote(id: string) {
    const list = await this.readJsonList<{ id: string }>('adminnotes');
    await this.writeJsonList('adminnotes', list.filter((n) => n.id !== id));
    return { ok: true };
  }

  // ---------- insight pages ----------

  private async zrange(key: string, limit: number) {
    const rows = await this.redis.zrevrange(key, 0, limit - 1, 'WITHSCORES');
    const items: { query: string; count: number }[] = [];
    for (let i = 0; i < rows.length; i += 2) items.push({ query: rows[i], count: Number(rows[i + 1]) });
    return items;
  }

  // Search stats kept in Redis by SearchService. Counting starts when this feature is deployed.
  async getSearchInsights() {
    const [top, zero, total, zeroTotal] = await Promise.all([
      this.zrange('search:top', 25),
      this.zrange('search:zero', 25),
      this.redis.get('search:total'),
      this.redis.get('search:zero:total'),
    ]);
    const t = Number(total ?? 0);
    const z = Number(zeroTotal ?? 0);
    return { top, zero, total: t, zeroTotal: z, hitRate: t ? Math.round(((t - z) / t) * 100) : null };
  }

  // Weekly sign-up cohorts: share of each cohort that signed in again in week 0, 1, 2 ...
  async getRetention() {
    const [rows, sizes, inactive, inactiveTop] = await Promise.all([
      this.prisma.$queryRaw<{ cohort: string; k: number; n: number }[]>(Prisma.sql`
        WITH c AS (SELECT id, date_trunc('week', "createdAt") AS wk FROM "User"
                   WHERE "createdAt" >= date_trunc('week', now()) - interval '7 weeks' AND "deletedAt" IS NULL)
        SELECT to_char(c.wk, 'YYYY-MM-DD') AS cohort,
               floor(extract(epoch from (date_trunc('week', s."createdAt") - c.wk)) / 604800)::int AS k,
               count(DISTINCT s."userId")::int AS n
        FROM c JOIN "Session" s ON s."userId" = c.id AND s."createdAt" >= c.wk
        GROUP BY 1, 2`),
      this.prisma.$queryRaw<{ cohort: string; n: number }[]>(Prisma.sql`
        SELECT to_char(date_trunc('week', "createdAt"), 'YYYY-MM-DD') AS cohort, count(*)::int AS n FROM "User"
        WHERE "createdAt" >= date_trunc('week', now()) - interval '7 weeks' AND "deletedAt" IS NULL GROUP BY 1`),
      this.prisma.user.count({ where: { deletedAt: null, createdAt: { lt: new Date(Date.now() - 30 * DAY) }, OR: [{ lastActiveDay: null }, { lastActiveDay: { lt: new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10) } }] } }),
      this.prisma.user.findMany({
        where: { deletedAt: null, createdAt: { lt: new Date(Date.now() - 30 * DAY) }, OR: [{ lastActiveDay: null }, { lastActiveDay: { lt: new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10) } }] },
        orderBy: { reputationScore: 'desc' },
        take: 10,
        select: { id: true, username: true, displayName: true, reputationScore: true, lastActiveDay: true },
      }),
    ]);
    const size = new Map(sizes.map((r) => [r.cohort, Number(r.n)]));
    const cohorts = [...size.keys()].sort().map((cohort) => {
      const total = size.get(cohort) ?? 0;
      const weeks: (number | null)[] = [];
      const ageWeeks = Math.floor((Date.now() - new Date(`${cohort}T00:00:00Z`).getTime()) / (7 * DAY));
      for (let k = 0; k <= 7; k++) {
        if (k > ageWeeks) { weeks.push(null); continue; }
        const hit = rows.find((r) => r.cohort === cohort && r.k === k);
        weeks.push(total ? Math.round((Number(hit?.n ?? 0) / total) * 100) : 0);
      }
      return { cohort, size: total, weeks };
    });
    return { cohorts, inactiveCount: inactive, inactiveTop };
  }

  async getReportAnalytics(days = 30) {
    const n = Math.min(Math.max(days, 7), 90);
    const since = new Date(Date.now() - n * DAY);
    const [byReason, byStatus, offenders, responders] = await Promise.all([
      this.prisma.report.groupBy({ by: ['reason'], where: { createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { reason: 'desc' } } }),
      this.prisma.report.groupBy({ by: ['status'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      this.prisma.$queryRaw<{ id: string; username: string; c: number }[]>(Prisma.sql`
        SELECT u.id, u.username, count(*)::int AS c FROM (
          SELECT p."authorId" AS uid FROM "Report" r JOIN "Post" p ON p.id = r."targetId" WHERE r."createdAt" >= ${since}
          UNION ALL
          SELECT a."authorId" AS uid FROM "Report" r JOIN "Answer" a ON a.id = r."targetId" WHERE r."createdAt" >= ${since}
        ) x JOIN "User" u ON u.id = x.uid WHERE u."deletedAt" IS NULL
        GROUP BY u.id HAVING count(*) >= 2 ORDER BY c DESC LIMIT 10`),
      this.prisma.$queryRaw<{ username: string; n: number; h: number }[]>(Prisma.sql`
        SELECT u.username, count(*)::int AS n, avg(extract(epoch from (r."resolvedAt" - r."createdAt")) / 3600)::float AS h
        FROM "Report" r JOIN "User" u ON u.id = r."resolvedBy"
        WHERE r."resolvedAt" >= ${since} GROUP BY u.id ORDER BY n DESC LIMIT 10`),
    ]);
    return {
      days: n,
      byReason: byReason.map((r) => ({ reason: r.reason, count: r._count._all })),
      byStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all })),
      repeatOffenders: offenders.map((r) => ({ id: r.id, username: r.username, reports: Number(r.c) })),
      responders: responders.map((r) => ({ username: r.username, resolved: Number(r.n), avgHours: Math.round(Number(r.h) * 10) / 10 })),
    };
  }

  // Last 7 days against the 7 before. Feeds the printable weekly report and its CSV.
  async getWeeklySummary() {
    const now = Date.now();
    const a = new Date(now - 7 * DAY);
    const b = new Date(now - 14 * DAY);
    const range = (from: Date, to?: Date) => ({ gte: from, ...(to ? { lt: to } : {}) });
    const pair = async (fn: (r: { gte: Date; lt?: Date }) => Promise<number>) => [await fn(range(a)), await fn(range(b, a))] as const;
    const [users, posts, answers, comments, reports, resolved, bans, views] = await Promise.all([
      pair((r) => this.prisma.user.count({ where: { createdAt: r } })),
      pair((r) => this.prisma.post.count({ where: { createdAt: r, status: { not: 'DELETED' } } })),
      pair((r) => this.prisma.answer.count({ where: { createdAt: r } })),
      pair((r) => this.prisma.comment.count({ where: { createdAt: r } })),
      pair((r) => this.prisma.report.count({ where: { createdAt: r } })),
      pair((r) => this.prisma.report.count({ where: { resolvedAt: r } })),
      pair((r) => this.prisma.auditLog.count({ where: { createdAt: r, action: 'USER_BAN' } })),
      pair((r) => this.prisma.postView.count({ where: { createdAt: r } })),
    ]);
    const row = (metric: string, v: readonly [number, number]) => ({ metric, current: v[0], previous: v[1] });
    return {
      generatedAt: new Date().toISOString(),
      from: a.toISOString(),
      to: new Date(now).toISOString(),
      rows: [
        row('New members', users), row('Posts', posts), row('Answers', answers), row('Comments', comments),
        row('Question views', views), row('Reports received', reports), row('Reports resolved', resolved), row('Members banned', bans),
      ],
    };
  }

  // One call for the whole visual dashboard: KPIs with trends, funnel, heatmap, language split,
  // leaderboards, health strip and the needs-attention list. Read-only.
  async getDashboard(days = 30) {
    const n = Math.min(Math.max(days, 7), 90);
    const now = Date.now();
    const since = new Date(now - n * DAY);
    const prevSince = new Date(now - 2 * n * DAY);
    const num = (v: unknown) => Number(v ?? 0);

    const [ts, ext] = await Promise.all([this.getTimeseries(n), this.getExtendedAnalytics()]);

    const [
      prevUsers, prevPosts, prevAnswers, prevLogins,
      views, signups, verified, contributedRows, returnedRows,
      heatRows, langRows, contributorRows, communityRows,
      health, unassigned, oldestReport, pendingUsers, pendingPosts, hotUnanswered,
    ] = await Promise.all([
      this.prisma.user.count({ where: { createdAt: { gte: prevSince, lt: since } } }),
      this.prisma.post.count({ where: { createdAt: { gte: prevSince, lt: since }, status: { not: 'DELETED' } } }),
      this.prisma.answer.count({ where: { createdAt: { gte: prevSince, lt: since } } }),
      this.prisma.session.count({ where: { createdAt: { gte: prevSince, lt: since } } }),
      this.prisma.postView.count({ where: { createdAt: { gte: since } } }),
      this.prisma.user.count({ where: { deletedAt: null, createdAt: { gte: since } } }),
      this.prisma.user.count({ where: { deletedAt: null, isVerified: true, createdAt: { gte: since } } }),
      this.prisma.$queryRaw<{ c: number }[]>(Prisma.sql`
        SELECT count(*)::int AS c FROM "User" u
        WHERE u."createdAt" >= ${since} AND u."deletedAt" IS NULL
          AND (EXISTS (SELECT 1 FROM "Post" p WHERE p."authorId" = u.id AND p."deletedAt" IS NULL)
            OR EXISTS (SELECT 1 FROM "Answer" a WHERE a."authorId" = u.id AND a."deletedAt" IS NULL))`),
      this.prisma.$queryRaw<{ c: number }[]>(Prisma.sql`
        SELECT count(DISTINCT s."userId")::int AS c FROM "Session" s
        JOIN "User" u ON u.id = s."userId"
        WHERE u."createdAt" >= ${since} AND u."deletedAt" IS NULL AND s."createdAt" > u."createdAt" + interval '1 day'`),
      this.prisma.$queryRaw<{ d: number; h: number; c: number }[]>(Prisma.sql`
        SELECT extract(dow from t)::int AS d, extract(hour from t)::int AS h, count(*)::int AS c FROM (
          SELECT ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dubai' AS t FROM "Post" WHERE "createdAt" >= ${since}
          UNION ALL
          SELECT ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dubai' AS t FROM "Answer" WHERE "createdAt" >= ${since}
        ) x GROUP BY 1, 2`),
      this.prisma.$queryRaw<{ d: string; l: string; c: number }[]>(Prisma.sql`
        SELECT to_char("createdAt", 'YYYY-MM-DD') AS d, "language"::text AS l, count(*)::int AS c
        FROM "Post" WHERE "createdAt" >= ${since} AND "deletedAt" IS NULL GROUP BY 1, 2`),
      this.prisma.$queryRaw<{ id: string; username: string; displayName: string; c: number }[]>(Prisma.sql`
        SELECT u.id, u.username, u."displayName", count(*)::int AS c FROM (
          SELECT "authorId" FROM "Post" WHERE "createdAt" >= ${since} AND "deletedAt" IS NULL AND "isAnonymous" = false
          UNION ALL
          SELECT "authorId" FROM "Answer" WHERE "createdAt" >= ${since} AND "deletedAt" IS NULL
        ) x JOIN "User" u ON u.id = x."authorId" WHERE u."deletedAt" IS NULL
        GROUP BY u.id ORDER BY c DESC LIMIT 5`),
      this.prisma.$queryRaw<{ slug: string; name: string; joined: number; members: number }[]>(Prisma.sql`
        SELECT c.slug, c.name, count(*)::int AS joined, c."memberCount" AS members
        FROM "CommunityMember" m JOIN "Community" c ON c.id = m."communityId"
        WHERE m."joinedAt" >= ${since} AND c."deletedAt" IS NULL
        GROUP BY c.id ORDER BY joined DESC LIMIT 5`),
      this.getHealthLite(),
      this.prisma.report.count({ where: { status: 'PENDING', assignedToId: null } }),
      this.prisma.report.findFirst({ where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' }, select: { id: true, createdAt: true, reason: true } }),
      this.prisma.user.count({ where: { deletedAt: null, isApproved: false } }),
      this.prisma.post.count({ where: { status: 'PENDING_REVIEW', deletedAt: null } }),
      this.prisma.post.count({ where: { type: 'QUESTION', status: 'PUBLISHED', deletedAt: null, answers: { none: {} }, viewCount: { gte: 20 } } }),
    ]);

    // Language split per day, one stacked point per date of the series.
    const langByDay = new Map<string, Record<string, number>>();
    for (const r of langRows) {
      const row = langByDay.get(r.d) ?? {};
      row[r.l] = num(r.c);
      langByDay.set(r.d, row);
    }
    const languages = ts.days.map((d) => ({
      date: d.date,
      MALAYALAM: langByDay.get(d.date)?.MALAYALAM ?? 0,
      ENGLISH: langByDay.get(d.date)?.ENGLISH ?? 0,
      MANGLISH: langByDay.get(d.date)?.MANGLISH ?? 0,
      MIXED: langByDay.get(d.date)?.MIXED ?? 0,
    }));

    // dow 0 = Sunday, in Gulf time (UTC+4).
    const heatmap: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
    for (const r of heatRows) if (r.d >= 0 && r.d < 7 && r.h >= 0 && r.h < 24) heatmap[r.d][r.h] = num(r.c);

    const attention: { key: string; label: string; count: number; href: string; tone: 'rose' | 'gold' | 'sky' }[] = [
      { key: 'unassigned', label: 'Pending reports nobody has taken', count: unassigned, href: '/admin/moderation', tone: 'rose' },
      { key: 'approvals', label: 'Members and posts waiting for approval', count: pendingUsers + pendingPosts, href: '/admin/pending', tone: 'gold' },
      { key: 'unanswered', label: 'Popular questions with no answer yet', count: hotUnanswered, href: '/admin/seo', tone: 'sky' },
    ];

    return {
      days: n,
      series: ts.days,
      previous: { users: prevUsers, posts: prevPosts, answers: prevAnswers, logins: prevLogins },
      funnel: [
        { stage: 'Question views', value: views },
        { stage: 'Sign-ups', value: signups },
        { stage: 'Verified', value: verified },
        { stage: 'Posted or answered', value: num(contributedRows[0]?.c) },
        { stage: 'Came back after a day', value: num(returnedRows[0]?.c) },
      ],
      health: {
        answeredRate: ext.answeredRate30d,
        reportResolutionRate: ext.reports30d ? Math.round((ext.resolved30d / ext.reports30d) * 100) : null,
        avgResolutionHours: ext.avgResolutionHours,
        unansweredQuestions: ext.unansweredQuestions30d,
        questions: ext.questions30d,
      },
      heatmap,
      languages,
      contributors: contributorRows.map((r) => ({ id: r.id, username: r.username, displayName: r.displayName, count: num(r.c) })),
      risingCommunities: communityRows.map((r) => ({ slug: r.slug, name: r.name, joined: num(r.joined), members: num(r.members) })),
      system: health,
      attention,
      oldestPendingReport: oldestReport,
    };
  }

  // Cheap status strip: database, Redis and queue backlog only.
  private async getHealthLite() {
    const [db, redis, queues] = await Promise.all([
      this.timed(() => this.prisma.$queryRaw`SELECT 1`),
      this.timed(() => this.redis.ping()),
      this.timed(() => this.getQueueStats(), 3000),
    ]);
    let waiting = 0;
    let failed = 0;
    for (const c of Object.values(queues.value ?? {}) as { waiting?: number; failed?: number }[]) {
      waiting += c.waiting ?? 0;
      failed += c.failed ?? 0;
    }
    return {
      database: { ok: db.ok, latencyMs: db.latencyMs },
      redis: { ok: redis.ok, latencyMs: redis.latencyMs },
      queues: { ok: queues.ok, waiting, failed },
    };
  }

  // ---------- users ----------

  async getUsers(opts: { q?: string; role?: UserRole; page?: number; limit?: number; pending?: boolean }) {
    const where: Prisma.UserWhereInput = { deletedAt: null };
    const q = opts.q?.trim();
    if (q) {
      where.OR = [
        { username: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (opts.role) where.role = opts.role;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (opts.pending) (where as any).isApproved = false;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true, username: true, displayName: true, email: true, role: true,
          bannedAt: true, bannedUntil: true, reputationScore: true, createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: rows.map(({ bannedAt, bannedUntil, ...u }) => ({ ...u, status: this.userStatus({ bannedAt, bannedUntil }), bannedUntil })),
      total,
      page: opts.page ?? 1,
      limit: opts.limit ?? 20,
    };
  }

  async getUserDetail(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, username: true, displayName: true, email: true, role: true, isVerified: true,
        reputationScore: true, bannedAt: true, bannedUntil: true, createdAt: true, deletedAt: true,
        _count: { select: { posts: true, answers: true, comments: true, reports: true } },
      },
    });
    if (!user || user.deletedAt) throw new NotFoundException('User not found');

    const history = await this.prisma.auditLog.findMany({
      where: { targetType: 'USER', targetId: id },
      select: { id: true, action: true, metadata: true, createdAt: true, actor: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const [notes, warnings] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { targetType: 'USER', targetId: id, action: 'USER_NOTE' },
        select: { id: true, metadata: true, createdAt: true, actor: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.auditLog.count({ where: { targetType: 'USER', targetId: id, action: 'USER_WARN' } }),
    ]);

    const { bannedAt, bannedUntil, deletedAt: _d, ...rest } = user;
    return { ...rest, bannedUntil, status: this.userStatus({ bannedAt, bannedUntil }), history, notes, warnings };
  }

  async banUser(actor: Actor, userId: string, days: number, reason?: string) {
    const target = await this.loadUser(userId);
    this.assertCanModerate(actor, target);
    const bannedUntil = days > 0 ? new Date(Date.now() + days * DAY) : null;
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { bannedAt: new Date(), bannedUntil },
      select: { id: true, bannedAt: true, bannedUntil: true },
    });
    await this.audit(actor.id, 'USER_BAN', 'USER', userId, { days, ...(reason ? { reason } : {}) });
    return updated;
  }

  async unbanUser(actor: Actor, userId: string) {
    const target = await this.loadUser(userId);
    this.assertCanModerate(actor, target);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { bannedAt: null, bannedUntil: null },
      select: { id: true, bannedAt: true },
    });
    await this.audit(actor.id, 'USER_UNBAN', 'USER', userId);
    return updated;
  }

  async changeUserRole(actor: Actor, userId: string, role: UserRole) {
    this.requireSuperAdmin(actor);
    if (actor.id === userId) throw new BadRequestException('You cannot change your own role');
    const target = await this.loadUser(userId);
    const previous = target.role;
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { role },
      select: { id: true, role: true },
    });
    await this.audit(actor.id, 'USER_ROLE_CHANGE', 'USER', userId, { from: previous, to: role });
    return updated;
  }

  // Private staff note on a user. Stored in the audit log, so there is no schema change.
  async addUserNote(actor: Actor, userId: string, note: string) {
    this.requireAdmin(actor);
    await this.loadUser(userId);
    const text = note.trim();
    if (!text) throw new BadRequestException('Note is empty');
    await this.audit(actor.id, 'USER_NOTE', 'USER', userId, { note: text });
    return { ok: true };
  }

  // Formal warning: recorded in the audit log and sent to the user as a notification.
  async warnUser(actor: Actor, userId: string, reason: string) {
    const target = await this.loadUser(userId);
    this.assertCanModerate(actor, target);
    const text = reason.trim();
    if (!text) throw new BadRequestException('A reason is required');
    await this.audit(actor.id, 'USER_WARN', 'USER', userId, { reason: text });
    await this.prisma.notification
      .create({ data: { userId, type: 'SYSTEM', title: 'Warning from the moderators', body: text, link: '/settings' } })
      .catch(() => undefined);
    return { ok: true };
  }

  // Staff accounts with their recent activity (admins and above).
  async getTeam(actor: Actor) {
    this.requireAdmin(actor);
    const members = await this.prisma.user.findMany({
      where: { deletedAt: null, role: { in: [...STAFF_ROLES] as UserRole[] } },
      select: { id: true, username: true, displayName: true, email: true, role: true, bannedAt: true, bannedUntil: true, createdAt: true },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    const ids = members.map((m) => m.id);
    const since = new Date(Date.now() - 30 * DAY);
    const [sessions, actions] = await Promise.all([
      this.prisma.session.groupBy({ by: ['userId'], where: { userId: { in: ids } }, _max: { createdAt: true } }),
      this.prisma.auditLog.groupBy({ by: ['actorId'], where: { actorId: { in: ids }, createdAt: { gte: since } }, _count: { _all: true } }),
    ]);
    const lastLogin = new Map(sessions.map((x) => [x.userId, x._max.createdAt]));
    const actionCount = new Map(actions.map((x) => [x.actorId, x._count._all]));
    return members.map(({ bannedAt, bannedUntil, ...m }) => ({
      ...m,
      status: this.userStatus({ bannedAt, bannedUntil }),
      lastLoginAt: lastLogin.get(m.id) ?? null,
      actions30d: actionCount.get(m.id) ?? 0,
    }));
  }

  // The caller's own recent security events (sign-ins, failures, 2FA changes).
  async getMyActivity(actor: Actor) {
    const rows = await this.prisma.auditLog.findMany({
      where: {
        OR: [
          { actorId: actor.id, action: { in: ['STAFF_LOGIN', 'LOGIN_FAILED', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'BACKUP_CODES_REGENERATED', 'SIGNED_OUT_EVERYWHERE'] } },
          { targetId: actor.id, action: { in: ['TWO_FACTOR_RESET', 'SESSIONS_REVOKED'] } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, action: true, createdAt: true, metadata: true },
    });
    return rows.map((r) => ({ id: r.id, action: r.action, at: r.createdAt, metadata: r.metadata }));
  }

  // Two-factor status of every staff member, plus recent security events (admins only).
  async getSecurityOverview(actor: Actor) {
    this.requireAdmin(actor);
    const members = await this.prisma.user.findMany({
      where: { deletedAt: null, role: { in: [...STAFF_ROLES] as UserRole[] } },
      select: { id: true, username: true, email: true, role: true, totpEnabledAt: true, totpBackupHashes: true },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    const ids = members.map((m) => m.id);
    const since = new Date(Date.now() - 7 * DAY);
    const [sessions, failures, events, required] = await Promise.all([
      this.prisma.session.groupBy({ by: ['userId'], where: { userId: { in: ids }, expiresAt: { gt: new Date() } }, _count: { _all: true } }),
      this.prisma.auditLog.groupBy({ by: ['targetId'], where: { action: 'LOGIN_FAILED', targetId: { in: ids }, createdAt: { gte: since } }, _count: { _all: true } }),
      this.prisma.auditLog.findMany({
        where: { action: { in: ['LOGIN_FAILED', 'STAFF_LOGIN', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'TWO_FACTOR_RESET', 'BACKUP_CODES_REGENERATED', 'SIGNED_OUT_EVERYWHERE', 'SESSIONS_REVOKED'] } },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: { id: true, action: true, createdAt: true, metadata: true, actor: { select: { username: true } }, targetId: true },
      }),
      getSetting<boolean>('security.require2faForStaff'),
    ]);
    const sessionCount = new Map(sessions.map((x) => [x.userId, x._count._all]));
    const failureCount = new Map(failures.map((x) => [x.targetId, x._count._all]));
    const names = new Map(members.map((m) => [m.id, m.username]));
    return {
      required,
      members: members.map((m) => ({
        id: m.id,
        username: m.username,
        email: m.email,
        role: m.role,
        twoFactor: !!m.totpEnabledAt,
        twoFactorSince: m.totpEnabledAt,
        backupRemaining: m.totpBackupHashes.length,
        activeSessions: sessionCount.get(m.id) ?? 0,
        failedLogins7d: failureCount.get(m.id) ?? 0,
      })),
      events: events.map((e) => ({
        id: e.id,
        action: e.action,
        at: e.createdAt,
        actor: e.actor?.username ?? null,
        target: e.targetId ? names.get(e.targetId) ?? null : null,
        metadata: e.metadata,
      })),
      summary: {
        staff: members.length,
        withTwoFactor: members.filter((m) => m.totpEnabledAt).length,
        admins: members.filter((m) => isAdminRole(m.role)).length,
        adminsWithTwoFactor: members.filter((m) => isAdminRole(m.role) && m.totpEnabledAt).length,
      },
    };
  }

  // Removes someone's two-factor setup, for a locked-out admin. Super admins only; never on yourself.
  async resetTwoFactor(actor: Actor, userId: string) {
    this.requireSuperAdmin(actor, 'Only super admins can reset two-factor sign-in');
    if (userId === actor.id) throw new BadRequestException('Turn off your own two-factor sign-in from your account settings');
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, totpEnabledAt: true } });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.user.update({ where: { id: userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpBackupHashes: [] } });
    await this.prisma.session.deleteMany({ where: { userId } });
    await this.audit(actor.id, 'TWO_FACTOR_RESET', 'USER', userId, {});
    return { ok: true };
  }

  // Signs a staff member out of every device. Super admins only.
  async revokeUserSessions(actor: Actor, userId: string) {
    this.requireSuperAdmin(actor, 'Only super admins can sign other people out');
    if (userId === actor.id) throw new BadRequestException('Use "Sign out everywhere" in your account settings');
    const { count } = await this.prisma.session.deleteMany({ where: { userId } });
    await this.audit(actor.id, 'SESSIONS_REVOKED', 'USER', userId, { sessions: count });
    return { ok: true, sessions: count };
  }

  // Who changed whose role, newest first (super admins only).
  async getRoleHistory(actor: Actor, opts: { page?: number; limit?: number }) {
    this.requireSuperAdmin(actor);
    const where: Prisma.AuditLogWhereInput = { action: 'USER_ROLE_CHANGE' };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        select: { id: true, targetId: true, metadata: true, createdAt: true, actor: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const targetIds = [...new Set(rows.map((r) => r.targetId).filter((x): x is string => !!x))];
    const users = await this.prisma.user.findMany({ where: { id: { in: targetIds } }, select: { id: true, username: true } });
    const names = new Map(users.map((u) => [u.id, u.username]));
    return {
      data: rows.map((r) => ({ ...r, target: r.targetId ? names.get(r.targetId) ?? null : null })),
      total,
      page: opts.page ?? 1,
      limit: opts.limit ?? 20,
    };
  }

  // Verified expert badge (plan: expert verification).
  async setVerified(actor: Actor, userId: string, verified: boolean) {
    this.requireAdmin(actor);
    await this.loadUser(userId);
    const updated = await this.prisma.user.update({ where: { id: userId }, data: { isVerified: verified }, select: { id: true, isVerified: true } });
    await this.audit(actor.id, verified ? 'USER_VERIFY' : 'USER_UNVERIFY', 'USER', userId);
    if (verified) {
      await this.prisma.notification
        .create({ data: { userId, type: 'SYSTEM', title: 'You are now verified ✔', body: 'Your profile now shows the verified badge.', link: '/me' } })
        .catch(() => undefined);
    }
    return updated;
  }

  // ---------- content ----------

  async getContent(opts: { filter?: 'all' | 'flagged'; status?: ContentStatus; q?: string; page?: number; limit?: number }) {
    const where: Prisma.PostWhereInput = { deletedAt: null };
    if (opts.status) where.status = opts.status;
    if (opts.filter === 'flagged') where.reports = { some: { status: 'PENDING' } };
    const q = opts.q?.trim();
    if (q) where.title = { contains: q, mode: 'insensitive' };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where,
        select: {
          id: true, title: true, language: true, voteScore: true, answerCount: true, status: true, createdAt: true,
          author: { select: { username: true } },
          community: { select: { name: true } },
          _count: { select: { reports: { where: { status: 'PENDING' } } } },
        },
        orderBy: { createdAt: 'desc' },
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.post.count({ where }),
    ]);

    return {
      data: rows.map(({ _count, ...p }) => ({ ...p, pendingReports: _count.reports })),
      total,
      page: opts.page ?? 1,
      limit: opts.limit ?? 20,
    };
  }

  async setPostStatus(actor: Actor, postId: string, status: 'REMOVED' | 'PUBLISHED') {
    const post = await this.prisma.post.findFirst({ where: { id: postId, deletedAt: null }, select: { id: true, status: true } });
    if (!post) throw new NotFoundException('Post not found');
    const updated = await this.prisma.post.update({
      where: { id: postId },
      data: { status },
      select: { id: true, status: true, title: true, seoSlug: true, authorId: true, author: { select: { email: true } } },
    });
    await this.audit(actor.id, status === 'REMOVED' ? 'CONTENT_REMOVE' : 'CONTENT_RESTORE', 'POST', postId, { from: post.status });
    // A question that was waiting for review gets a decision notice. Other removals and restores stay quiet.
    if (post.status === 'PENDING_REVIEW') {
      if (status === 'PUBLISHED') this.announcePublished(updated);
      else {
        void noticeUser({
          userId: updated.authorId,
          email: updated.author?.email,
          title: 'Your question was not published',
          body: `Your question "${updated.title}" was not approved, so it will not appear on askvyo. You can ask a new question any time. നിങ്ങളുടെ ചോദ്യം പ്രസിദ്ധീകരിച്ചിട്ടില്ല.`,
          link: '/ask',
        });
      }
    }
    return { id: updated.id, status: updated.status };
  }

  // ---------- reports & moderation ----------

  async getReports(opts: { status?: string; reason?: string; assignee?: string; actorId?: string; page?: number; limit?: number }) {
    const where: Prisma.ReportWhereInput = {};
    if (opts.status && opts.status !== 'ALL') where.status = opts.status as ReportStatus;
    else if (!opts.status) where.status = 'PENDING';
    if (opts.reason) where.reason = opts.reason;
    if (opts.assignee === 'me' && opts.actorId) where.assignedToId = opts.actorId;
    else if (opts.assignee === 'unassigned') where.assignedToId = null;

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.report.findMany({
        where,
        select: {
          id: true, targetType: true, targetId: true, reason: true, details: true, status: true, createdAt: true, resolvedAt: true,
          assignedToId: true,
          reporter: { select: { username: true } },
          resolver: { select: { username: true } },
          assignee: { select: { username: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.report.count({ where }),
    ]);

    const postIds = rows.filter((r) => r.targetType === 'POST').map((r) => r.targetId);
    const answerIds = rows.filter((r) => r.targetType === 'ANSWER').map((r) => r.targetId);
    const [posts, answers] = await Promise.all([
      postIds.length
        ? this.prisma.post.findMany({ where: { id: { in: postIds } }, select: { id: true, title: true, body: true, status: true, authorId: true, author: { select: { username: true } } } })
        : Promise.resolve([]),
      answerIds.length
        ? this.prisma.answer.findMany({ where: { id: { in: answerIds } }, select: { id: true, body: true, status: true, authorId: true, author: { select: { username: true } } } })
        : Promise.resolve([]),
    ]);
    const postMap = new Map(posts.map((p) => [p.id, p]));
    const answerMap = new Map(answers.map((a) => [a.id, a]));

    // How many reports each content author has attracted in total (repeat offenders).
    const authorIds = [...new Set([...posts.map((p) => p.authorId), ...answers.map((a) => a.authorId)])];
    const authorCounts = new Map<string, number>(
      await Promise.all(
        authorIds.map(async (authorId) => {
          const n = await this.prisma.report.count({ where: { OR: [{ post: { authorId } }, { answer: { authorId } }] } });
          return [authorId, n] as [string, number];
        }),
      ),
    );

    const data = rows.map((r) => {
      const snippet = (s?: string) => (s ? s.slice(0, 240) : undefined);
      let target: { title?: string; snippet?: string; status?: string; author?: { id: string; username: string; reports: number } } | null = null;
      if (r.targetType === 'POST') {
        const p = postMap.get(r.targetId);
        target = p
          ? { title: p.title, snippet: snippet(p.body), status: p.status, author: { id: p.authorId, username: p.author.username, reports: authorCounts.get(p.authorId) ?? 0 } }
          : null;
      } else if (r.targetType === 'ANSWER') {
        const a = answerMap.get(r.targetId);
        target = a
          ? { snippet: snippet(a.body), status: a.status, author: { id: a.authorId, username: a.author.username, reports: authorCounts.get(a.authorId) ?? 0 } }
          : null;
      }
      return { ...r, target };
    });

    return { data, total, page: opts.page ?? 1, limit: opts.limit ?? 20 };
  }

  async resolveReport(actor: Actor, reportId: string, action: 'DISMISS' | 'REMOVE' | 'WARN') {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Report not found');
    if (report.status === 'RESOLVED') throw new BadRequestException('Report is already resolved');

    await this.prisma.$transaction(async (tx) => {
      if (action === 'REMOVE') {
        if (report.targetType === 'POST') {
          await tx.post.update({ where: { id: report.targetId }, data: { status: 'REMOVED' } });
        } else if (report.targetType === 'ANSWER') {
          await tx.answer.update({ where: { id: report.targetId }, data: { status: 'REMOVED' } });
        } else if (report.targetType === 'COMMENT') {
          await tx.comment.update({ where: { id: report.targetId }, data: { status: 'REMOVED' } });
        }
      }
      await tx.moderationLog.create({
        data: {
          moderatorId: actor.id,
          reportId,
          action: action as ModerationAction,
          notes: `${action} by ${actor.role}`,
        },
      });
      await tx.report.update({ where: { id: reportId }, data: { status: 'RESOLVED', resolvedBy: actor.id, resolvedAt: new Date() } });
    });

    await this.audit(actor.id, `REPORT_${action}`, 'REPORT', reportId, {
      targetType: report.targetType,
      targetId: report.targetId,
    });
    return { id: reportId, status: 'RESOLVED' as const };
  }

  async bulkResolveReports(actor: Actor, reportIds: string[], action: 'DISMISS' | 'REMOVE' | 'WARN') {
    if (!reportIds.length) throw new BadRequestException('No reports selected');

    const reports = await this.prisma.report.findMany({
      where: { id: { in: reportIds } },
    });

    const unresolved = reports.filter((r) => r.status !== 'RESOLVED');
    if (!unresolved.length) throw new BadRequestException('All selected reports are already resolved');

    await this.prisma.$transaction(async (tx) => {
      // Remove content if action is REMOVE
      if (action === 'REMOVE') {
        const postIds = unresolved.filter((r) => r.targetType === 'POST').map((r) => r.targetId);
        const answerIds = unresolved.filter((r) => r.targetType === 'ANSWER').map((r) => r.targetId);
        const commentIds = unresolved.filter((r) => r.targetType === 'COMMENT').map((r) => r.targetId);

        if (postIds.length) await tx.post.updateMany({ where: { id: { in: postIds } }, data: { status: 'REMOVED' } });
        if (answerIds.length) await tx.answer.updateMany({ where: { id: { in: answerIds } }, data: { status: 'REMOVED' } });
        if (commentIds.length) await tx.comment.updateMany({ where: { id: { in: commentIds } }, data: { status: 'REMOVED' } });
      }

      // Create moderation logs
      await tx.moderationLog.createMany({
        data: unresolved.map((r) => ({
          moderatorId: actor.id,
          reportId: r.id,
          action: action as ModerationAction,
          notes: `Bulk ${action} by ${actor.role}`,
        })),
      });

      // Mark reports as resolved
      await tx.report.updateMany({
        where: { id: { in: unresolved.map((r) => r.id) } },
        data: { status: 'RESOLVED', resolvedBy: actor.id, resolvedAt: new Date() },
      });
    });

    // Audit bulk action
    await this.audit(actor.id, `REPORTS_BULK_${action}`, 'REPORT', reportIds.join(','), {
      count: unresolved.length,
    });

    return { processed: unresolved.length };
  }

  // ---------- badges ----------

  async getBadges(actor: Actor) {
    this.requireAdmin(actor);
    const rows = await this.prisma.badge.findMany({
      select: { id: true, name: true, description: true, type: true, createdAt: true, _count: { select: { users: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(({ _count, ...b }) => ({ ...b, holders: _count.users }));
  }

  async createBadge(actor: Actor, dto: { name: string; description?: string }) {
    this.requireAdmin(actor);
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Name is required');
    try {
      const b = await this.prisma.badge.create({
        data: { name, description: dto.description?.trim() || null, type: 'MANUAL' },
        select: { id: true, name: true },
      });
      await this.audit(actor.id, 'BADGE_CREATE', 'BADGE', b.id, { name });
      return b;
    } catch (e) {
      this.dupGuard(e, 'badge');
    }
  }

  async awardBadge(actor: Actor, badgeId: string, username: string) {
    this.requireAdmin(actor);
    const badge = await this.prisma.badge.findUnique({ where: { id: badgeId }, select: { id: true, name: true } });
    if (!badge) throw new NotFoundException('Badge not found');
    const user = await this.prisma.user.findFirst({
      where: { username: { equals: username.trim().replace(/^@/, ''), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('No user with that username');
    try {
      await this.prisma.userBadge.create({ data: { userId: user.id, badgeId } });
    } catch (e) {
      if ((e as { code?: string })?.code === 'P2002') throw new BadRequestException('They already have this badge');
      throw e;
    }
    await this.audit(actor.id, 'BADGE_AWARD', 'USER', user.id, { badge: badge.name });
    await this.prisma.notification
      .create({ data: { userId: user.id, type: 'SYSTEM', title: `You earned the “${badge.name}” badge`, body: 'Thanks for helping the community.', link: '/me' } })
      .catch(() => undefined);
    return { ok: true };
  }

  async revokeBadge(actor: Actor, badgeId: string, username: string) {
    this.requireAdmin(actor);
    const user = await this.prisma.user.findFirst({
      where: { username: { equals: username.trim().replace(/^@/, ''), mode: 'insensitive' } },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('No user with that username');
    const res = await this.prisma.userBadge.deleteMany({ where: { userId: user.id, badgeId } });
    if (!res.count) throw new BadRequestException('They do not have this badge');
    await this.audit(actor.id, 'BADGE_REVOKE', 'USER', user.id, { badgeId });
    return { ok: true };
  }

  // ---------- SEO ----------

  // Pages worth fixing for search: popular questions with no answer, very short questions, empty communities.
  async getSeoReport(actor: Actor) {
    this.requireAdmin(actor);
    const published: Prisma.PostWhereInput = { deletedAt: null, status: 'PUBLISHED' };
    const [total, unansweredCount, unanswered, thin, emptyCommunities] = await Promise.all([
      this.prisma.post.count({ where: published }),
      this.prisma.post.count({ where: { ...published, answerCount: 0 } }),
      this.prisma.post.findMany({
        where: { ...published, answerCount: 0 },
        select: { id: true, title: true, seoSlug: true, viewCount: true, createdAt: true },
        orderBy: { viewCount: 'desc' },
        take: 20,
      }),
      // Prisma cannot filter on text length, so this one is raw SQL: published questions under 60 characters of body.
      this.prisma.$queryRaw<{ id: string; title: string; seoSlug: string; viewCount: number; createdAt: Date }[]>`
        SELECT "id", "title", "seoSlug", "viewCount", "createdAt" FROM "Post"
        WHERE "deletedAt" IS NULL AND "status" = 'PUBLISHED' AND length("body") < 60
        ORDER BY "viewCount" DESC LIMIT 20`,
      this.prisma.community.findMany({
        where: { deletedAt: null, isPublic: true, postCount: 0 },
        select: { id: true, name: true, slug: true, parent: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);
    return { total, sitemapLimit: 5000, unansweredCount, unanswered, thin, emptyCommunities };
  }

  // ---------- site settings ----------

  async getSettings(actor: Actor) {
    this.requireAdmin(actor);
    return Promise.all(SETTINGS.map(async (d) => ({ ...d, value: await getSetting<boolean | number>(d.key) })));
  }

  async setSetting(actor: Actor, key: string, value: boolean | number) {
    this.requireSuperAdmin(actor, 'Only super admins can change site settings');
    const def = settingDef(key);
    if (!def) throw new BadRequestException('Unknown setting');
    if (typeof value !== def.type) throw new BadRequestException(`Expected a ${def.type}`);
    if (def.type === 'number') {
      const n = value as number;
      if (!Number.isInteger(n) || n < (def.min ?? 0) || n > (def.max ?? 1_000_000)) {
        throw new BadRequestException(`Enter a whole number from ${def.min ?? 0} to ${def.max ?? 1_000_000}`);
      }
    }
    const previous = await getSetting<boolean | number>(key);
    await saveSetting(key, value);
    await this.audit(actor.id, 'SETTING_SET', 'SETTING', key, { from: previous, to: value });
    return { key, value };
  }

  // ---------- more exports ----------

  async exportCsv(actor: Actor, kind: 'posts' | 'reports' | 'audit' | 'summary'): Promise<string> {
    this.requireAdmin(actor);
    // Quote every cell; neutralise spreadsheet formula injection.
    const cell = (v: unknown) => {
      let s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    let head: string[];
    let lines: string[];
    if (kind === 'posts') {
      const rows = await this.prisma.post.findMany({
        where: { deletedAt: null },
        select: { id: true, title: true, status: true, language: true, voteScore: true, answerCount: true, createdAt: true, author: { select: { username: true } }, community: { select: { slug: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50_000,
      });
      head = ['id', 'title', 'status', 'language', 'votes', 'answers', 'author', 'community', 'createdAt'];
      lines = rows.map((p) => [p.id, p.title, p.status, p.language, p.voteScore, p.answerCount, p.author.username, p.community?.slug, p.createdAt].map(cell).join(','));
    } else if (kind === 'reports') {
      const rows = await this.prisma.report.findMany({
        select: { id: true, targetType: true, targetId: true, reason: true, status: true, createdAt: true, resolvedAt: true, reporter: { select: { username: true } }, resolver: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50_000,
      });
      head = ['id', 'targetType', 'targetId', 'reason', 'status', 'reporter', 'resolvedBy', 'createdAt', 'resolvedAt'];
      lines = rows.map((r) => [r.id, r.targetType, r.targetId, r.reason, r.status, r.reporter.username, r.resolver?.username, r.createdAt, r.resolvedAt].map(cell).join(','));
    } else if (kind === 'summary') {
      const sm = await this.getWeeklySummary();
      head = ['metric', 'last 7 days', 'previous 7 days', 'change'];
      lines = sm.rows.map((r) => [r.metric, r.current, r.previous, r.current - r.previous].map(cell).join(','));
    } else {
      const rows = await this.prisma.auditLog.findMany({
        select: { id: true, action: true, targetType: true, targetId: true, metadata: true, createdAt: true, actor: { select: { username: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50_000,
      });
      head = ['id', 'action', 'actor', 'targetType', 'targetId', 'details', 'createdAt'];
      lines = rows.map((a) => [a.id, a.action, a.actor?.username, a.targetType, a.targetId, a.metadata, a.createdAt].map(cell).join(','));
    }
    await this.audit(actor.id, `${kind.toUpperCase()}_EXPORT`, 'EXPORT', kind, { rows: lines.length });
    return [head.join(','), ...lines].join('\n');
  }

  // ---------- danger zone ----------

  // Closes an account: signs them out everywhere, blocks login, and can hide everything they posted.
  // Rows are kept (soft delete) so reports and history still resolve; nothing is erased from the database.
  async deleteUser(actor: Actor, userId: string, removeContent: boolean) {
    this.requireSuperAdmin(actor, 'Only super admins can delete accounts');
    if (actor.id === userId) throw new BadRequestException('You cannot delete your own account here');
    const target = await this.loadUser(userId);
    if (isSuperAdminRole(target.role)) throw new ForbiddenException('Demote a super admin before deleting the account');
    const counts = { posts: 0, answers: 0, comments: 0 };
    await this.prisma.$transaction(async (tx) => {
      if (removeContent) {
        counts.posts = (await tx.post.updateMany({ where: { authorId: userId, status: { not: 'REMOVED' } }, data: { status: 'REMOVED' } })).count;
        counts.answers = (await tx.answer.updateMany({ where: { authorId: userId, status: { not: 'REMOVED' } }, data: { status: 'REMOVED' } })).count;
        counts.comments = (await tx.comment.updateMany({ where: { authorId: userId, status: { not: 'REMOVED' } }, data: { status: 'REMOVED' } })).count;
      }
      await tx.session.deleteMany({ where: { userId } });
      await tx.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
    });
    await this.audit(actor.id, 'USER_DELETE', 'USER', userId, { removeContent, ...counts });
    return { ok: true, ...counts };
  }

  // Assign a report to a staff member (or clear it with null). A pending report moves to UNDER_REVIEW.
  async assignReport(actor: Actor, reportId: string, assigneeId: string | null) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId }, select: { id: true, status: true } });
    if (!report) throw new NotFoundException('Report not found');
    if (report.status === 'RESOLVED') throw new BadRequestException('Report is already resolved');
    if (assigneeId) {
      const user = await this.loadUser(assigneeId);
      if (!(STAFF_ROLES as readonly string[]).includes(user.role)) throw new BadRequestException('Reports can only be assigned to staff');
    }
    const status: ReportStatus = assigneeId ? 'UNDER_REVIEW' : 'PENDING';
    await this.prisma.report.update({ where: { id: reportId }, data: { assignedToId: assigneeId, status } });
    await this.audit(actor.id, 'REPORT_ASSIGN', 'REPORT', reportId, { assigneeId });
    return { id: reportId, assignedToId: assigneeId, status };
  }

  // Per-moderator workload: reports resolved, how fast, and what they did. Admins only.
  async getModeratorActivity(actor: Actor, days = 30) {
    this.requireAdmin(actor);
    const since = new Date(Date.now() - days * DAY);
    const staff = await this.prisma.user.findMany({
      where: { deletedAt: null, role: { in: [...STAFF_ROLES] as UserRole[] } },
      select: { id: true, username: true, role: true },
    });
    const ids = staff.map((m) => m.id);
    const [resolved, logs, open] = await Promise.all([
      this.prisma.report.findMany({
        where: { resolvedBy: { in: ids }, resolvedAt: { gte: since } },
        select: { resolvedBy: true, createdAt: true, resolvedAt: true },
        take: 5000,
      }),
      this.prisma.moderationLog.groupBy({ by: ['moderatorId', 'action'], where: { moderatorId: { in: ids }, createdAt: { gte: since } }, _count: { _all: true } }),
      this.prisma.report.groupBy({ by: ['assignedToId'], where: { assignedToId: { in: ids }, status: { not: 'RESOLVED' } }, _count: { _all: true } }),
    ]);
    return staff
      .map((m) => {
        const mine = resolved.filter((r) => r.resolvedBy === m.id && r.resolvedAt);
        const total = mine.reduce((sum, r) => sum + (r.resolvedAt!.getTime() - r.createdAt.getTime()), 0);
        const byAction: Record<string, number> = {};
        for (const l of logs) if (l.moderatorId === m.id) byAction[l.action] = l._count._all;
        return {
          id: m.id,
          username: m.username,
          role: m.role,
          resolved: mine.length,
          avgHours: mine.length ? Math.round((total / mine.length / 3_600_000) * 10) / 10 : null,
          byAction,
          assignedOpen: open.find((o) => o.assignedToId === m.id)?._count._all ?? 0,
        };
      })
      .sort((a, b) => b.resolved - a.resolved);
  }

  // New accounts that look like spam: links in their first posts, a burst of posts, not yet approved.
  async getSpamCandidates(actor: Actor) {
    this.requireAdmin(actor);
    const since = new Date(Date.now() - 3 * DAY);
    const last24h = new Date(Date.now() - DAY);
    const link = { body: { contains: 'http' } };
    const users = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        bannedAt: null,
        createdAt: { gte: since },
        role: 'USER',
        OR: [{ posts: { some: link } }, { answers: { some: link } }, { posts: { some: { createdAt: { gte: last24h } } } }],
      },
      select: {
        id: true, username: true, email: true, createdAt: true, isApproved: true,
        _count: {
          select: {
            posts: { where: { createdAt: { gte: last24h } } },
            answers: { where: { createdAt: { gte: last24h } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const linkCounts = await Promise.all(
      users.map(async (u) => ({
        id: u.id,
        posts: await this.prisma.post.count({ where: { authorId: u.id, ...link } }),
        answers: await this.prisma.answer.count({ where: { authorId: u.id, ...link } }),
      })),
    );
    const links = new Map(linkCounts.map((l) => [l.id, l.posts + l.answers]));
    return users
      .map((u) => {
        const linkItems = links.get(u.id) ?? 0;
        const burst = u._count.posts + u._count.answers;
        const score = linkItems * 2 + (burst >= 5 ? 3 : burst >= 3 ? 1 : 0) + (u.isApproved ? 0 : 1);
        return {
          id: u.id,
          username: u.username,
          email: u.email,
          createdAt: u.createdAt,
          isApproved: u.isApproved,
          linkItems,
          last24h: burst,
          score,
        };
      })
      .filter((u) => u.score >= 2)
      .sort((a, b) => b.score - a.score);
  }

  // Apply one action to many users. Each user is checked on its own; failures are reported, not fatal.
  async bulkUsers(actor: Actor, ids: string[], action: 'BAN' | 'UNBAN' | 'VERIFY' | 'APPROVE', opts: { days?: number; reason?: string } = {}) {
    if (!ids.length) throw new BadRequestException('No users selected');
    if (ids.length > 100) throw new BadRequestException('Select at most 100 users at a time');
    let processed = 0;
    const failed: { id: string; reason: string }[] = [];
    for (const id of [...new Set(ids)]) {
      try {
        if (action === 'BAN') await this.banUser(actor, id, opts.days ?? 7, opts.reason);
        else if (action === 'UNBAN') await this.unbanUser(actor, id);
        else if (action === 'VERIFY') await this.setVerified(actor, id, true);
        else await this.approveUser(actor, id);
        processed++;
      } catch (e) {
        failed.push({ id, reason: e instanceof Error ? e.message : 'Failed' });
      }
    }
    return { processed, failed };
  }

  async bulkContent(actor: Actor, ids: string[], action: 'REMOVE' | 'RESTORE') {
    if (!ids.length) throw new BadRequestException('No posts selected');
    if (ids.length > 100) throw new BadRequestException('Select at most 100 posts at a time');
    let processed = 0;
    for (const id of [...new Set(ids)]) {
      try {
        await this.setPostStatus(actor, id, action === 'REMOVE' ? 'REMOVED' : 'PUBLISHED');
        processed++;
      } catch {
        // already gone: skip
      }
    }
    return { processed, failed: [] as { id: string; reason: string }[] };
  }

  // ---------- communities ----------

  async getCommunities(opts: { q?: string; page?: number; limit?: number }) {
    const where: Prisma.CommunityWhereInput = { deletedAt: null };
    const q = opts.q?.trim();
    if (q) where.OR = [{ name: { contains: q, mode: 'insensitive' } }, { slug: { contains: q } }];
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.community.findMany({
        where,
        select: {
          id: true, name: true, slug: true, description: true, isPublic: true, memberCount: true, postCount: true, createdAt: true,
          parentId: true, parent: { select: { name: true } },
        },
        orderBy: { memberCount: 'desc' },
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.community.count({ where }),
    ]);
    return { data: rows, total, page: opts.page ?? 1, limit: opts.limit ?? 20 };
  }

  // ---------- audit log ----------

  async getAuditLog(opts: { action?: string; page?: number; limit?: number }) {
    const where: Prisma.AuditLogWhereInput = opts.action ? { action: opts.action } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        select: {
          id: true, action: true, targetType: true, targetId: true, metadata: true, createdAt: true,
          actor: { select: { username: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { data: rows, total, page: opts.page ?? 1, limit: opts.limit ?? 20 };
  }

  // ---------- system ----------

  async getQueueStats() {
    return {
      'generate-embedding': await this.embeddingQueue.getJobCounts(),
      'duplicate-detection': await this.duplicateQueue.getJobCounts(),
      'answer-quality': await this.qualityQueue.getJobCounts(),
      'compute-trending': await this.trendingQueue.getJobCounts(),
      'build-feed': await this.feedQueue.getJobCounts(),
    };
  }

  async getFeatureFlags(): Promise<Record<string, boolean>> {
    const flags = await this.redis.hgetall('feature_flags');
    const result: Record<string, boolean> = {};
    Object.entries(flags).forEach(([key, val]) => {
      result[key] = val === 'true';
    });
    return result;
  }

  async setFeatureFlag(actor: Actor, key: string, enabled: boolean): Promise<void> {
    this.requireAdmin(actor);
    const previous = (await this.redis.hget('feature_flags', key)) ?? null;
    await this.redis.hset('feature_flags', key, enabled ? 'true' : 'false');
    await this.audit(actor.id, 'FLAG_SET', 'FLAG', key, { from: previous, to: enabled });
  }

  async getTopViews(limit = 20) {
    const [questions, answers] = await Promise.all([
      this.prisma.post.findMany({
        where: { deletedAt: null, status: 'PUBLISHED' },
        orderBy: { viewCount: 'desc' },
        take: limit,
        select: { title: true, seoSlug: true, viewCount: true },
      }),
      this.prisma.answer.findMany({
        where: { deletedAt: null },
        orderBy: { viewCount: 'desc' },
        take: limit,
        select: { id: true, viewCount: true, post: { select: { seoSlug: true, title: true } } },
      }),
    ]);
    return { questions, answers };
  }

  // Searches that returned nothing, most frequent first (kept in Redis by SearchService).
  async getZeroResultSearches(limit = 20) {
    const rows = await this.redis.zrevrange('search:zero', 0, limit - 1, 'WITHSCORES');
    const items: { query: string; count: number }[] = [];
    for (let i = 0; i < rows.length; i += 2) items.push({ query: rows[i], count: Number(rows[i + 1]) });
    return { items };
  }

  async getAnalytics() {
    const now = Date.now();
    const d1 = new Date(now - DAY);
    const d7 = new Date(now - 7 * DAY);
    const d30 = new Date(now - 30 * DAY);

    const [sessions1d, sessions30d, answers7d, posts7d, totalUsers, topCommunities, languageBreakdown] = await Promise.all([
      this.prisma.session.count({ where: { createdAt: { gte: d1 } } }),
      this.prisma.session.count({ where: { createdAt: { gte: d30 } } }),
      this.prisma.answer.count({ where: { createdAt: { gte: d7 } } }),
      this.prisma.post.count({ where: { createdAt: { gte: d7 } } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.community.findMany({
        where: { deletedAt: null },
        select: { name: true, memberCount: true, postCount: true },
        orderBy: { memberCount: 'desc' },
        take: 6,
      }),
      this.prisma.post.groupBy({ by: ['language'], _count: { id: true } }),
    ]);

    return {
      sessions1d,
      sessions30d,
      answers7d,
      posts7d,
      totalUsers,
      answerRate: posts7d > 0 ? Number((answers7d / posts7d).toFixed(2)) : 0,
      topCommunities,
      languageBreakdown: languageBreakdown.map((item) => ({ name: item.language, count: item._count.id })),
    };
  }

  // ---------- communities (manage) ----------

  private dupGuard(e: unknown, what: string): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new BadRequestException(`A ${what} with that slug or name already exists`);
    }
    throw e;
  }

  async createCommunity(actor: Actor, dto: { name: string; slug: string; description?: string; isPublic?: boolean; parentId?: string }) {
    this.requireAdmin(actor);
    if (dto.parentId) {
      const parent = await this.prisma.community.findFirst({ where: { id: dto.parentId, deletedAt: null }, select: { parentId: true } });
      if (!parent) throw new BadRequestException('Parent category not found');
      if (parent.parentId) throw new BadRequestException('Sub-categories can only go one level deep');
    }
    try {
      const c = await this.prisma.community.create({
        data: { name: dto.name.trim(), slug: dto.slug, description: dto.description?.trim() || null, isPublic: dto.isPublic ?? true, createdBy: actor.id, parentId: dto.parentId || null },
        select: { id: true, slug: true, name: true },
      });
      await this.audit(actor.id, 'COMMUNITY_CREATE', 'COMMUNITY', c.id, { slug: c.slug, parentId: dto.parentId ?? null });
      return c;
    } catch (e) {
      this.dupGuard(e, 'community');
    }
  }

  // Creates a starter set of communities, skipping any slug that already exists.
  async createStarterCommunities(actor: Actor) {
    this.requireAdmin(actor);
    const starters = [
      ['kerala', 'Kerala', 'കേരളം — places, culture, news and everyday life in Kerala.'],
      ['gulf-life', 'Gulf Life', 'ഗൾഫ് ജീവിതം — living and working in the UAE and GCC.'],
      ['jobs-careers', 'Jobs & Careers', 'ജോലി — job search, interviews, visas and career advice.'],
      ['health-ayurveda', 'Health & Ayurveda', 'ആരോഗ്യം — health, Ayurveda and wellbeing.'],
      ['technology', 'Technology', 'സാങ്കേതികം — phones, computers, apps and the internet.'],
      ['education', 'Education', 'വിദ്യാഭ്യാസം — schools, colleges, exams and studying abroad.'],
      ['money-business', 'Money & Business', 'പണം — savings, banking, NRI finance and small business.'],
      ['food-recipes', 'Food & Recipes', 'ഭക്ഷണം — Kerala recipes and cooking tips.'],
      ['travel', 'Travel', 'യാത്ര — trips, tickets, places to visit.'],
      ['malayalam-language', 'Malayalam Language', 'മലയാളം — words, grammar, literature and translation.'],
      ['movies-entertainment', 'Movies & Entertainment', 'സിനിമ — Malayalam cinema, music and shows.'],
      ['law-documents', 'Law & Documents', 'നിയമം — passports, Emirates ID, attestations and legal questions.'],
    ] as const;
    const existing = new Set(
      (await this.prisma.community.findMany({ where: { slug: { in: starters.map((s) => s[0]) } }, select: { slug: true } })).map((c) => c.slug),
    );
    const toCreate = starters.filter(([slug]) => !existing.has(slug));
    if (toCreate.length) {
      await this.prisma.community.createMany({
        data: toCreate.map(([slug, name, description]) => ({ slug, name, description, isPublic: true, createdBy: actor.id })),
        skipDuplicates: true,
      });
      await this.audit(actor.id, 'COMMUNITY_CREATE_STARTERS', 'COMMUNITY', 'starter', { slugs: toCreate.map((s) => s[0]) });
    }
    return { created: toCreate.length, skipped: starters.length - toCreate.length };
  }

  async updateCommunity(actor: Actor, id: string, dto: { name?: string; description?: string; isPublic?: boolean }) {
    this.requireAdmin(actor);
    const found = await this.prisma.community.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!found) throw new NotFoundException('Community not found');
    const data: Prisma.CommunityUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.description !== undefined) data.description = dto.description.trim() || null;
    if (dto.isPublic !== undefined) data.isPublic = dto.isPublic;
    const c = await this.prisma.community.update({ where: { id }, data, select: { id: true, name: true, isPublic: true } });
    await this.audit(actor.id, 'COMMUNITY_UPDATE', 'COMMUNITY', id, { ...dto });
    return c;
  }

  async deleteCommunity(actor: Actor, id: string) {
    this.requireAdmin(actor);
    const found = await this.prisma.community.findFirst({ where: { id, deletedAt: null }, select: { id: true, slug: true } });
    if (!found) throw new NotFoundException('Community not found');
    await this.prisma.community.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit(actor.id, 'COMMUNITY_DELETE', 'COMMUNITY', id, { slug: found.slug });
    return { id, deleted: true };
  }

  // ---------- tags ----------

  async getTags(opts: { q?: string; page?: number; limit?: number }) {
    const q = opts.q?.trim();
    const where: Prisma.TagWhereInput = q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { slug: { contains: q } }] } : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.tag.findMany({
        where,
        select: { id: true, name: true, slug: true, postCount: true, createdAt: true },
        orderBy: [{ postCount: 'desc' }, { name: 'asc' }],
        ...this.paging(opts.page, opts.limit),
      }),
      this.prisma.tag.count({ where }),
    ]);
    return { data: rows, total, page: opts.page ?? 1, limit: opts.limit ?? 20 };
  }

  async createTag(actor: Actor, dto: { name: string; slug: string }) {
    this.requireAdmin(actor);
    try {
      const t = await this.prisma.tag.create({ data: { name: dto.name.trim(), slug: dto.slug }, select: { id: true, name: true, slug: true } });
      await this.audit(actor.id, 'TAG_CREATE', 'TAG', t.id, { slug: t.slug });
      return t;
    } catch (e) {
      this.dupGuard(e, 'tag');
    }
  }

  async renameTag(actor: Actor, id: string, name: string) {
    this.requireAdmin(actor);
    const found = await this.prisma.tag.findUnique({ where: { id }, select: { name: true } });
    if (!found) throw new NotFoundException('Tag not found');
    try {
      const t = await this.prisma.tag.update({ where: { id }, data: { name: name.trim() }, select: { id: true, name: true } });
      await this.audit(actor.id, 'TAG_RENAME', 'TAG', id, { from: found.name, to: t.name });
      return t;
    } catch (e) {
      this.dupGuard(e, 'tag');
    }
  }

  async deleteTag(actor: Actor, id: string) {
    this.requireAdmin(actor);
    const found = await this.prisma.tag.findUnique({ where: { id }, select: { slug: true, postCount: true } });
    if (!found) throw new NotFoundException('Tag not found');
    await this.prisma.tag.delete({ where: { id } }); // PostTag rows cascade
    await this.audit(actor.id, 'TAG_DELETE', 'TAG', id, { slug: found.slug, postCount: found.postCount });
    return { id, deleted: true };
  }

  // ---------- announcements ----------

  async sendAnnouncement(actor: Actor, dto: { title: string; body: string; link?: string; audience: 'ALL' | 'STAFF' | 'COMMUNITY'; communityId?: string; sendAt?: string }) {
    this.requireAdmin(actor);
    if (dto.sendAt) {
      const at = new Date(dto.sendAt).getTime();
      if (Number.isNaN(at)) throw new BadRequestException('Invalid send time');
      if (at > Date.now() + 30 * DAY) throw new BadRequestException('Schedule at most 30 days ahead');
      if (at > Date.now() + 60_000) {
        if (dto.audience === 'COMMUNITY') {
          if (!dto.communityId) throw new BadRequestException('Choose a community');
          const c = await this.prisma.community.findFirst({ where: { id: dto.communityId, deletedAt: null }, select: { id: true } });
          if (!c) throw new BadRequestException('Community not found');
        }
        const id = `ann_${Date.now()}`;
        const { sendAt: _sendAt, ...rest } = dto;
        await this.audit(actor.id, 'ANNOUNCEMENT_SCHEDULED', 'ANNOUNCEMENT', id, { ...rest, title: dto.title.trim(), body: dto.body.trim(), sendAt: new Date(at).toISOString(), state: 'PENDING' });
        return { id, scheduled: true, sendAt: new Date(at).toISOString(), recipients: 0 };
      }
    }
    return this.deliverAnnouncement(actor, dto);
  }

  async getScheduledAnnouncements() {
    const rows = await this.prisma.auditLog.findMany({
      where: { action: 'ANNOUNCEMENT_SCHEDULED', metadata: { path: ['state'], equals: 'PENDING' } },
      select: { id: true, metadata: true, createdAt: true, actor: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { data: rows };
  }

  async cancelScheduledAnnouncement(actor: Actor, id: string) {
    this.requireAdmin(actor);
    const row = await this.prisma.auditLog.findFirst({ where: { id, action: 'ANNOUNCEMENT_SCHEDULED', metadata: { path: ['state'], equals: 'PENDING' } } });
    if (!row) throw new NotFoundException('Not found or already sent');
    const res = await this.prisma.auditLog.updateMany({
      where: { id, metadata: { path: ['state'], equals: 'PENDING' } },
      data: { metadata: { ...(row.metadata as object), state: 'CANCELLED' } as Prisma.InputJsonValue },
    });
    if (res.count === 0) throw new BadRequestException('Already sent');
    await this.audit(actor.id, 'ANNOUNCEMENT_CANCEL', 'ANNOUNCEMENT', id, {});
    return { ok: true };
  }

  // Called every minute by AnnouncementSchedulerService. Each row is claimed first so it is sent once.
  async publishDueAnnouncements() {
    const rows = await this.prisma.auditLog.findMany({
      where: { action: 'ANNOUNCEMENT_SCHEDULED', metadata: { path: ['state'], equals: 'PENDING' } },
      take: 20,
    });
    for (const row of rows) {
      const m = row.metadata as { sendAt?: string; title: string; body: string; link?: string; audience: 'ALL' | 'STAFF' | 'COMMUNITY'; communityId?: string };
      if (!m.sendAt || new Date(m.sendAt).getTime() > Date.now()) continue;
      const claim = await this.prisma.auditLog.updateMany({
        where: { id: row.id, metadata: { path: ['state'], equals: 'PENDING' } },
        data: { metadata: { ...m, state: 'SENDING' } as Prisma.InputJsonValue },
      });
      if (claim.count === 0 || !row.actorId) continue;
      try {
        const res = await this.deliverAnnouncement({ id: row.actorId, role: 'ADMIN' } as Actor, { title: m.title, body: m.body, link: m.link, audience: m.audience, communityId: m.communityId });
        await this.prisma.auditLog.update({ where: { id: row.id }, data: { metadata: { ...m, state: 'SENT', recipients: res.recipients, sentAt: new Date().toISOString() } as Prisma.InputJsonValue } });
      } catch (e) {
        await this.prisma.auditLog.update({ where: { id: row.id }, data: { metadata: { ...m, state: 'FAILED', error: e instanceof Error ? e.message : 'error' } as Prisma.InputJsonValue } });
      }
    }
  }

  private async deliverAnnouncement(actor: Actor, dto: { title: string; body: string; link?: string; audience: 'ALL' | 'STAFF' | 'COMMUNITY'; communityId?: string }) {
    const where: Prisma.UserWhereInput = { deletedAt: null };
    let communityName: string | null = null;
    if (dto.audience === 'STAFF') where.role = { in: [...STAFF_ROLES] as UserRole[] };
    if (dto.audience === 'COMMUNITY') {
      if (!dto.communityId) throw new BadRequestException('Choose a community');
      const community = await this.prisma.community.findFirst({ where: { id: dto.communityId, deletedAt: null }, select: { name: true } });
      if (!community) throw new BadRequestException('Community not found');
      communityName = community.name;
      where.communityMemberships = { some: { communityId: dto.communityId } };
    }
    const users = await this.prisma.user.findMany({ where, select: { id: true } });
    const title = dto.title.trim();
    const body = dto.body.trim();
    for (let i = 0; i < users.length; i += 1000) {
      await this.prisma.notification.createMany({
        data: users.slice(i, i + 1000).map((u) => ({ userId: u.id, type: 'SYSTEM' as const, title, body, link: dto.link || null })),
      });
    }
    const id = `ann_${Date.now()}`;
    await this.audit(actor.id, 'ANNOUNCEMENT_SEND', 'ANNOUNCEMENT', id, { title, body, link: dto.link ?? null, audience: dto.audience, communityId: dto.communityId ?? null, community: communityName, recipients: users.length });
    return { id, recipients: users.length };
  }

  async getAnnouncements() {
    const rows = await this.prisma.auditLog.findMany({
      where: { action: 'ANNOUNCEMENT_SEND' },
      select: { id: true, metadata: true, createdAt: true, actor: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
    return { data: rows };
  }

  // ---------- system health & export ----------

  private async timed<T>(fn: () => Promise<T>, ms = 2000): Promise<{ ok: boolean; latencyMs: number; value?: T; error?: string }> {
    const t0 = Date.now();
    try {
      const value = await Promise.race([fn(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
      return { ok: true, latencyMs: Date.now() - t0, value };
    } catch (e) {
      return { ok: false, latencyMs: Date.now() - t0, error: e instanceof Error ? e.message : 'error' };
    }
  }

  async getSystemHealth() {
    const [db, dbSize, redis, redisMem, queues, counts] = await Promise.all([
      this.timed(() => this.prisma.$queryRaw`SELECT 1`),
      this.timed(() => this.prisma.$queryRaw<{ size: bigint }[]>`SELECT pg_database_size(current_database()) AS size`),
      this.timed(() => this.redis.ping()),
      this.timed(() => this.redis.info('memory')),
      this.timed(() => this.getQueueStats(), 3000),
      Promise.all([
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.post.count({ where: { deletedAt: null } }),
        this.prisma.answer.count(),
        this.prisma.comment.count(),
        this.prisma.community.count({ where: { deletedAt: null } }),
        this.prisma.tag.count(),
        this.prisma.notification.count(),
      ]),
    ]);
    const mem = process.memoryUsage();
    const usedMem = /used_memory:(\d+)/.exec(redisMem.value ?? '')?.[1];
    const [users, posts, answers, comments, communities, tags, notifications] = counts;
    return {
      checkedAt: new Date().toISOString(),
      database: { ok: db.ok, latencyMs: db.latencyMs, error: db.error, sizeBytes: dbSize.value ? Number(dbSize.value[0]?.size ?? 0) : null },
      redis: { ok: redis.ok, latencyMs: redis.latencyMs, error: redis.error, usedMemoryBytes: usedMem ? Number(usedMem) : null },
      queues: { ok: queues.ok, error: queues.error, stats: queues.value ?? {} },
      api: { uptimeSec: Math.round(process.uptime()), rssBytes: mem.rss, heapUsedBytes: mem.heapUsed, node: process.version, env: process.env.NODE_ENV ?? 'development' },
      counts: { users, posts, answers, comments, communities, tags, notifications },
    };
  }

  async exportUsersCsv(actor: Actor): Promise<string> {
    this.requireAdmin(actor);
    const rows = await this.prisma.user.findMany({
      where: { deletedAt: null },
      select: { id: true, username: true, displayName: true, email: true, role: true, reputationScore: true, bannedAt: true, bannedUntil: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 50_000,
    });
    // Quote every cell; neutralise spreadsheet formula injection.
    const cell = (v: unknown) => {
      let s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const head = ['id', 'username', 'displayName', 'email', 'role', 'status', 'reputation', 'createdAt'];
    const lines = rows.map((u) =>
      [u.id, u.username, u.displayName, u.email, u.role, this.userStatus(u), u.reputationScore, u.createdAt].map(cell).join(','),
    );
    await this.audit(actor.id, 'USERS_EXPORT', 'USER', 'all', { rows: rows.length });
    return [head.join(','), ...lines].join('\n');
  }

  // ── Admin notifications ──────────────────────────────────────────────────

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getExtendedAnalytics() {
    const now = Date.now();
    const d7 = new Date(now - 7 * DAY);
    const d14 = new Date(now - 14 * DAY);
    const d30 = new Date(now - 30 * DAY);

    const [newUsers7d, newUsersPrev7d, questions30d, unansweredQuestions30d, reports30d, resolved30d, resolvedRows] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null, createdAt: { gte: d7 } } }),
      this.prisma.user.count({ where: { deletedAt: null, createdAt: { gte: d14, lt: d7 } } }),
      this.prisma.post.count({ where: { type: 'QUESTION', status: 'PUBLISHED', deletedAt: null, createdAt: { gte: d30 } } }),
      this.prisma.post.count({ where: { type: 'QUESTION', status: 'PUBLISHED', deletedAt: null, createdAt: { gte: d30 }, answers: { none: {} } } }),
      this.prisma.report.count({ where: { createdAt: { gte: d30 } } }),
      this.prisma.report.count({ where: { createdAt: { gte: d30 }, status: { not: 'PENDING' } } }),
      this.prisma.report.findMany({ where: { resolvedAt: { gte: d30 } }, select: { createdAt: true, resolvedAt: true }, take: 1000 }),
    ]);

    const hours = resolvedRows
      .filter((r) => r.resolvedAt)
      .map((r) => (r.resolvedAt!.getTime() - r.createdAt.getTime()) / 3_600_000);
    const avgResolutionHours = hours.length ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10 : null;

    return {
      newUsers7d,
      newUsersPrev7d,
      questions30d,
      unansweredQuestions30d,
      answeredRate30d: questions30d ? Math.round((1 - unansweredQuestions30d / questions30d) * 100) : null,
      reports30d,
      resolved30d,
      avgResolutionHours,
    };
  }

  private get an(): any { return (this.prisma as any).adminNotification; }

  async getAdminNotifications(unreadOnly = false) {
    const where = unreadOnly ? { isRead: false } : {};
    const [items, unreadCount] = await Promise.all([
      this.an.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.an.count({ where: { isRead: false } }),
    ]);
    return { items, unreadCount };
  }

  async markAdminNotificationRead(id: string) {
    await this.an.update({ where: { id }, data: { isRead: true } });
    return { success: true };
  }

  async markAllAdminNotificationsRead() {
    await this.an.updateMany({ where: { isRead: false }, data: { isRead: true } });
    return { success: true };
  }

  // ── Approval ─────────────────────────────────────────────────────────────

  // A waiting question went live: tell the author and let search engines know.
  private announcePublished(post: { title: string; seoSlug: string; authorId: string; author?: { email: string } | null }) {
    void noticeUser({
      userId: post.authorId,
      email: post.author?.email,
      title: 'Your question is now published',
      body: `Your question "${post.title}" was approved and is now live on askvyo. നിങ്ങളുടെ ചോദ്യം ഇപ്പോൾ പ്രസിദ്ധീകരിച്ചു.`,
      link: `/q/${post.seoSlug}`,
    });
    void pingIndexNow(post.seoSlug).catch(() => undefined);
  }

  async approveUser(actor: Actor, userId: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.update({
      where: { id: userId },
      data: { isApproved: true },
      select: { id: true, username: true, displayName: true, email: true },
    }) as { id: string; username: string; displayName: string; email: string };
    await this.an.updateMany({
      where: { type: 'USER_REGISTRATION', relatedUserId: userId, isRead: false },
      data: { isRead: true },
    });
    await this.creditReferrer(userId);
    await this.audit(actor.id, 'USER_APPROVED', 'USER', userId, { username: user.username });
    void noticeUser({
      userId,
      email: user.email,
      title: 'Your askvyo account is approved',
      body: 'Welcome to askvyo! Your account is approved and you can sign in now. നിങ്ങളുടെ അക്കൗണ്ട് അംഗീകരിച്ചു, ഇപ്പോൾ ലോഗിൻ ചെയ്യാം.',
      link: '/login',
    });
    return { success: true, user: { id: user.id, username: user.username, displayName: user.displayName } };
  }

  // Credits the referrer once, when the referred account is approved, up to REFERRAL_CAP accounts.
  private async creditReferrer(userId: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const prisma = this.prisma as any;
    const referred = await prisma.user.findUnique({ where: { id: userId }, select: { referredById: true, referralCreditedAt: true } });
    if (!referred?.referredById || referred.referralCreditedAt) return;
    const credited = await prisma.user.count({ where: { referredById: referred.referredById, referralCreditedAt: { not: null } } });
    if (credited >= REFERRAL_CAP) return;
    const claimed = await prisma.user.updateMany({ where: { id: userId, referralCreditedAt: null }, data: { referralCreditedAt: new Date() } });
    if (claimed.count === 1) {
      await prisma.user.update({ where: { id: referred.referredById }, data: { reputationScore: { increment: REFERRAL_REPUTATION } } });
    }
  }

  async rejectUser(actor: Actor, userId: string) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() }, select: { email: true } });
    await this.an.updateMany({
      where: { type: 'USER_REGISTRATION', relatedUserId: userId, isRead: false },
      data: { isRead: true },
    });
    await this.audit(actor.id, 'USER_REJECTED', 'USER', userId, {});
    void noticeUser({
      userId,
      email: user.email,
      inApp: false,
      title: 'Your askvyo registration was not approved',
      body: `We could not approve your registration. You can register again after ${REREGISTER_AFTER_DAYS} days. നിങ്ങളുടെ രജിസ്ട്രേഷൻ അംഗീകരിക്കാൻ കഴിഞ്ഞില്ല; ${REREGISTER_AFTER_DAYS} ദിവസത്തിനു ശേഷം വീണ്ടും രജിസ്റ്റർ ചെയ്യാം.`,
    });
    return { success: true };
  }

  async approveContent(actor: Actor, postId: string) {
    const post = await this.prisma.post.update({
      where: { id: postId },
      data: { status: 'PUBLISHED' },
      select: { id: true, title: true, seoSlug: true, authorId: true, author: { select: { email: true } } },
    });
    await this.an.updateMany({
      where: { type: 'NEW_QUESTION', relatedPostId: postId, isRead: false },
      data: { isRead: true },
    });
    await this.audit(actor.id, 'CONTENT_APPROVED', 'POST', postId, { title: post.title });
    this.announcePublished(post);
    return { success: true, post: { id: post.id, title: post.title } };
  }

  // Duplicate questions management
  async listDuplicateCandidates(status = 'PENDING', limit = 50) {
    const rows = await this.prisma.duplicateCandidate.findMany({
      where: { status },
      include: {
        sourcePost: { select: { id: true, seoSlug: true, title: true, answerCount: true, voteScore: true } },
        targetPost: { select: { id: true, seoSlug: true, title: true, answerCount: true, voteScore: true } },
      },
      orderBy: { score: 'desc' },
      take: Math.min(limit, 100),
    });
    return { data: rows };
  }

  async dismissDuplicate(actor: Actor, id: string) {
    await this.prisma.duplicateCandidate.update({ where: { id }, data: { status: 'DISMISSED' } });
    await this.audit(actor.id, 'DUPLICATE_DISMISSED', 'POST', id, {});
    return { success: true };
  }

  /**
   * Merge sourcePostId INTO targetPostId:
   * - Move all answers, comments, votes, bookmarks to target
   * - Redirect source by soft-deleting it and setting redirectTo
   * - Mark duplicate candidate as MERGED
   */
  async mergeQuestions(actor: Actor, sourcePostId: string, targetPostId: string) {
    if (sourcePostId === targetPostId) throw new Error('Cannot merge a question with itself');

    const [source, target] = await Promise.all([
      this.prisma.post.findUnique({ where: { id: sourcePostId }, select: { id: true, title: true, seoSlug: true } }),
      this.prisma.post.findUnique({ where: { id: targetPostId }, select: { id: true, title: true, seoSlug: true } }),
    ]);
    if (!source || !target) throw new Error('One or both posts not found');

    // Move answers that don't already exist on target
    const existingAuthorIds = new Set(
      (await this.prisma.answer.findMany({ where: { postId: targetPostId }, select: { authorId: true } })).map((a) => a.authorId),
    );
    const sourceAnswers = await this.prisma.answer.findMany({ where: { postId: sourcePostId }, select: { id: true, authorId: true } });
    const toMove = sourceAnswers.filter((a) => !existingAuthorIds.has(a.authorId));

    await this.prisma.$transaction([
      // Move answers
      ...toMove.map((a) => this.prisma.answer.update({ where: { id: a.id }, data: { postId: targetPostId } })),
      // Move comments on the source post
      this.prisma.comment.updateMany({ where: { postId: sourcePostId }, data: { postId: targetPostId } }),
      // Move bookmarks (skipDuplicates not available in updateMany; just attempt)
      this.prisma.bookmark.updateMany({ where: { postId: sourcePostId }, data: { postId: targetPostId } }),
      // Soft-delete source and mark as removed (redirects handled at query time)
      this.prisma.post.update({ where: { id: sourcePostId }, data: { deletedAt: new Date(), status: 'REMOVED' } }),
      // Update answer counts on target
      this.prisma.post.update({ where: { id: targetPostId }, data: { answerCount: { increment: toMove.length } } }),
      // Mark duplicate candidate as merged
      this.prisma.duplicateCandidate.updateMany({
        where: {
          OR: [
            { sourcePostId, targetPostId },
            { sourcePostId: targetPostId, targetPostId: sourcePostId },
          ],
        },
        data: { status: 'MERGED' },
      }),
    ]);

    await this.audit(actor.id, 'QUESTIONS_MERGED', 'POST', targetPostId, { sourceId: sourcePostId, sourceTitle: source.title });
    return { success: true, movedAnswers: toMove.length, targetSlug: target.seoSlug };
  }
}
