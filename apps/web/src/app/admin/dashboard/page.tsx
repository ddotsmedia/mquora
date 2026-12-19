import Link from 'next/link';
import { Ban, FileText, MessageSquare, ShieldAlert, Users, LogIn } from 'lucide-react';
import { adminFetch } from '@/lib/admin-server';
import { Badge, EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import { ActivityChart, HorizontalBars, LanguageChart, type DailyPoint, type LanguagePoint } from '@/components/admin/Charts';
import { Donut, Funnel, Gauge, Heatmap, KpiCard, RangeSwitch, StatusChip } from '@/components/admin/DashboardViz';

type Stats = {
  topCommunities: { name: string; slug: string; memberCount: number; postCount: number }[];
};
type Dash = {
  days: number;
  series: DailyPoint[];
  previous: { users: number; posts: number; answers: number; logins: number };
  funnel: { stage: string; value: number }[];
  health: { answeredRate: number | null; reportResolutionRate: number | null; avgResolutionHours: number | null; unansweredQuestions: number; questions: number };
  heatmap: number[][];
  languages: LanguagePoint[];
  contributors: { id: string; username: string; displayName: string; count: number }[];
  risingCommunities: { slug: string; name: string; joined: number; members: number }[];
  system: { database: { ok: boolean; latencyMs: number }; redis: { ok: boolean; latencyMs: number }; queues: { ok: boolean; waiting: number; failed: number } };
  attention: { key: string; label: string; count: number; href: string; tone: 'rose' | 'gold' | 'sky' }[];
  oldestPendingReport: { id: string; createdAt: string; reason: string } | null;
};
type Report = { id: string; targetType: string; reason: string; createdAt: string; reporter: { username: string } };
type AuditRow = { id: string; action: string; targetType: string | null; createdAt: string; actor: { username: string } | null };

const sum = (rows: DailyPoint[], k: keyof Omit<DailyPoint, 'date'>) => rows.reduce((a, r) => a + r[k], 0);
const col = (rows: DailyPoint[], k: keyof Omit<DailyPoint, 'date'>) => rows.map((r) => r[k]);
const toneClass = { rose: 'border-rose-500/30 bg-rose-500/10 text-rose-200', gold: 'border-amber-500/30 bg-amber-500/10 text-amber-200', sky: 'border-sky-500/30 bg-sky-500/10 text-sky-200' } as const;

function greeting() {
  const h = (new Date().getUTCHours() + 4) % 24;
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: daysParam } = await searchParams;
  const range = [7, 30, 90].includes(Number(daysParam)) ? Number(daysParam) : 30;
  const [dash, stats, reports, audit] = await Promise.all([
    adminFetch<Dash>('/dashboard', { query: { days: range } }),
    adminFetch<Stats>('/stats'),
    adminFetch<{ data: Report[] }>('/reports', { query: { status: 'PENDING', limit: 5 } }),
    adminFetch<{ data: AuditRow[] }>('/audit-log', { query: { limit: 6 } }),
  ]);

  const d = dash.series;
  const tot = { users: sum(d, 'users'), posts: sum(d, 'posts'), answers: sum(d, 'answers'), logins: sum(d, 'logins') };
  const open = dash.attention.reduce((a, x) => a + x.count, 0);
  const summary = `${tot.users} new members, ${tot.answers} answers and ${tot.posts} posts in the last ${dash.days} days`;
  const sys = dash.system;
  const waiting = dash.attention.find((a) => a.key === 'unassigned')?.count ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}`}
        description={`${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dubai' })} · ${summary}${open ? ` · ${open} items need attention` : ''}`}
        actions={<RangeSwitch current={dash.days} />}
      />

      <div className="flex flex-wrap gap-2">
        <StatusChip label="Database" ok={sys.database.ok} detail={`${sys.database.latencyMs} ms`} />
        <StatusChip label="Redis" ok={sys.redis.ok} detail={`${sys.redis.latencyMs} ms`} />
        <StatusChip label="Queues" ok={sys.queues.ok && sys.queues.failed === 0} detail={`${sys.queues.waiting} waiting · ${sys.queues.failed} failed`} />
        <Link href="/admin/system" className="px-2 py-1 text-xs text-[var(--accent)] hover:underline">System details →</Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="New members" total={tot.users} series={col(d, 'users')} previousTotal={dash.previous.users} icon={Users} tone="green" hint={`vs previous ${dash.days} days`} href="/admin/users" />
        <KpiCard label="Posts" total={tot.posts} series={col(d, 'posts')} previousTotal={dash.previous.posts} icon={FileText} tone="gold" hint={`vs previous ${dash.days} days`} href="/admin/content" />
        <KpiCard label="Answers" total={tot.answers} series={col(d, 'answers')} previousTotal={dash.previous.answers} icon={MessageSquare} tone="sky" hint={`vs previous ${dash.days} days`} />
        <KpiCard label="Sign-ins" total={tot.logins} series={col(d, 'logins')} previousTotal={dash.previous.logins} icon={LogIn} tone="violet" hint={`vs previous ${dash.days} days`} />
        <KpiCard label="Reports to take" total={waiting} series={[]} previousTotal={0} icon={ShieldAlert} tone="rose" hint={dash.oldestPendingReport ? `oldest waiting since ${formatDate(dash.oldestPendingReport.createdAt)}` : 'queue is clear'} href="/admin/moderation" />
      </div>

      {open > 0 && (
        <Panel title="Needs your attention">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {dash.attention.map((a) => (
              <Link key={a.key} href={a.href} className={`rounded-xl border p-4 ${toneClass[a.tone]} ${a.count === 0 ? 'opacity-50' : ''}`}>
                <p className="text-3xl font-semibold">{a.count}</p>
                <p className="mt-1 text-sm">{a.label}</p>
              </Link>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title={`Activity · last ${dash.days} days`} className="xl:col-span-2">
          <ActivityChart data={d} />
        </Panel>
        <Panel title="Member journey">
          <Funnel stages={dash.funnel} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Community health">
          <div className="space-y-5">
            <Gauge label="Questions answered" value={dash.health.answeredRate} tone="green" hint={`${dash.health.questions - dash.health.unansweredQuestions} of ${dash.health.questions} in 30 days`} />
            <Gauge label="Reports resolved" value={dash.health.reportResolutionRate} tone="sky" hint="last 30 days" />
            <Gauge label="Avg time to resolve" value={dash.health.avgResolutionHours} suffix="h" fill={dash.health.avgResolutionHours === null ? 0 : Math.max(5, 100 - dash.health.avgResolutionHours * 4)} tone="gold" hint="reports, last 30 days" />
          </div>
        </Panel>
        <Panel title="Answered vs open questions">
          <Donut
            parts={[
              { label: 'Answered', value: Math.max(0, dash.health.questions - dash.health.unansweredQuestions), tone: 'green' },
              { label: 'No answer yet', value: dash.health.unansweredQuestions, tone: 'rose' },
            ]}
          />
          <p className="mt-4 text-xs text-[var(--text-muted)]">Questions asked in the last 30 days.</p>
        </Panel>
        <Panel title="Posts by language">
          <LanguageChart data={dash.languages} height={200} />
        </Panel>
      </div>

      <Panel title="When the community is active">
        <Heatmap grid={dash.heatmap} />
      </Panel>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Top contributors">
          {dash.contributors.length ? (
            <ol className="space-y-3">
              {dash.contributors.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 text-sm">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-2)] text-xs font-semibold text-[var(--accent)]">{i + 1}</span>
                  <Link href={`/admin/users/${c.id}`} className="min-w-0 flex-1 truncate hover:underline">{c.displayName} <span className="text-[var(--text-muted)]">@{c.username}</span></Link>
                  <span className="font-medium">{c.count}</span>
                </li>
              ))}
            </ol>
          ) : <EmptyState title="No activity in this range" />}
        </Panel>
        <Panel title="Fastest growing communities">
          {dash.risingCommunities.length ? (
            <HorizontalBars data={dash.risingCommunities.map((c) => ({ name: c.name, value: c.joined }))} color="#D4A017" />
          ) : <EmptyState title="No new members joined communities" />}
        </Panel>
        <Panel title="Top communities by posts">
          {stats.topCommunities.length ? (
            <HorizontalBars data={stats.topCommunities.map((c) => ({ name: c.name, value: c.postCount }))} />
          ) : <EmptyState title="No communities yet" />}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel
          title="Reports waiting for review"
          action={<Link href="/admin/moderation" className="text-xs text-[var(--accent)] hover:underline">Open queue →</Link>}
        >
          {reports.data.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {reports.data.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.reason.replace(/_/g, ' ').toLowerCase()}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {r.targetType.toLowerCase()} · reported by @{r.reporter.username} · {formatDate(r.createdAt)}
                    </p>
                  </div>
                  <Badge value="PENDING" />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Queue is clear" description="No pending reports." />
          )}
        </Panel>

        <Panel
          title="Recent admin activity"
          action={<Link href="/admin/audit" className="text-xs text-[var(--accent)] hover:underline">Full log →</Link>}
        >
          {audit.data.length ? (
            <ul className="divide-y divide-[var(--border)]">
              {audit.data.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate">
                      <span className="font-medium">@{a.actor?.username ?? 'system'}</span>{' '}
                      <span className="text-[var(--text-secondary)]">{a.action.toLowerCase().replace(/_/g, ' ')}</span>
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{formatDate(a.createdAt)}</p>
                  </div>
                  <Ban className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No admin actions yet" />
          )}
        </Panel>
      </div>
    </div>
  );
}
