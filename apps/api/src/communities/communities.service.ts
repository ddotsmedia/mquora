import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import slug from 'slug';
import { sharedPrisma } from '../shared/prisma';
import { noticeUser } from '../shared/user-notice';
import { isAdminRole } from '../shared/roles';
import { getSetting } from '../shared/settings';
import { romanize } from '../lib/romanize';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// A declined join request can be sent again after this many days.
const JOIN_RETRY_AFTER_DAYS = 7;

@Injectable()
export class CommunitiesService {
  private prisma = sharedPrisma;

  async create(dto: Record<string, unknown>, userId: string) {
    const { name, description, isPublic, parentId } = dto;
    if (parentId) return this.createSubCategory(String(parentId), String(name), userId, description as string | undefined);
    const communitySlug = slug(name as string, { lower: true });

    const community = await this.prisma.community.create({
      data: {
        slug: communitySlug,
        name: name as string,
        description: description as string,
        isPublic: (isPublic as boolean) ?? true,
        createdBy: userId,
        members: { create: { userId, role: 'MODERATOR' } },
      },
      select: { id: true, slug: true, name: true, description: true, isPublic: true, createdBy: true },
    });

    return community;
  }

  // Adds a sub-category under a top-level category, or returns the one that already exists
  // with the same name (case-insensitive). Sub-categories are one level deep and inherit the
  // parent's visibility. The creator is not made a moderator; staff and the parent's moderators govern.
  private async createSubCategory(parentId: string, rawName: string, userId: string, description?: string) {
    const name = rawName.trim().replace(/\s+/g, ' ');
    if (name.length < 3 || name.length > 50) throw new BadRequestException('Sub-category name must be 3 to 50 characters');

    const parent = await this.prisma.community.findFirst({
      where: { id: parentId, deletedAt: null },
      select: { id: true, slug: true, isPublic: true, parentId: true },
    });
    if (!parent) throw new NotFoundException('Category not found');
    if (parent.parentId) throw new BadRequestException('A sub-category cannot have its own sub-categories');
    if (!parent.isPublic) {
      const member = await this.prisma.communityMember.findUnique({ where: { communityId_userId: { communityId: parent.id, userId } }, select: { id: true } });
      if (!member) throw new ForbiddenException('Only members can add sub-categories to a private community');
    }

    const select = { id: true, slug: true, name: true, description: true, isPublic: true, parentId: true } as const;
    const findExisting = () =>
      this.prisma.community.findFirst({ where: { parentId: parent.id, deletedAt: null, name: { equals: name, mode: 'insensitive' } }, select });

    const existing = await findExisting();
    if (existing) return { ...existing, existing: true };

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!isAdminRole(user?.role)) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const made = await this.prisma.community.count({ where: { createdBy: userId, parentId: { not: null }, createdAt: { gte: since } } });
      const limit = await getSetting<number>('limits.subcategoriesPerDay'); // per user, to keep spam out
      if (made >= limit) throw new ForbiddenException('You have added the maximum number of sub-categories for today');
    }

    // Malayalam names have no Latin letters, so romanize them for the slug.
    const base = `${parent.slug}-${slug(romanize(name), { lower: true }) || 'sub'}`.slice(0, 80);
    let candidate = base;
    for (let i = 2; i < 30 && (await this.prisma.community.findUnique({ where: { slug: candidate }, select: { id: true } })); i++) {
      candidate = `${base}-${i}`;
    }

    try {
      const created = await this.prisma.community.create({
        data: { slug: candidate, name, description: description?.trim() || null, isPublic: parent.isPublic, createdBy: userId, parentId: parent.id },
        select,
      });
      return { ...created, existing: false };
    } catch (e) {
      // Two people adding the same sub-category at once: return the one that won.
      if ((e as { code?: string }).code === 'P2002') {
        const winner = await findExisting();
        if (winner) return { ...winner, existing: true };
      }
      throw e;
    }
  }

  // Top-level categories by default; pass parentId to list the sub-categories of one category.
  async findAll(cursor?: string, limit = 20, parentId?: string) {
    const whereClause = cursor ? { createdAt: { lt: new Date(cursor) } } : {};

    const communities = await this.prisma.community.findMany({
      // parentId '*' lists every sub-category (used by the sitemap); empty lists top-level communities.
      where: { ...whereClause, deletedAt: null, ...(parentId === '*' ? { parentId: { not: null }, isPublic: true } : { parentId: parentId || null }) },
      select: { id: true, slug: true, name: true, description: true, isPublic: true, memberCount: true, postCount: true, createdAt: true, parentId: true },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });

    const hasMore = communities.length > limit;
    const data = communities.slice(0, limit);
    const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].createdAt.toISOString() : null;

    return { data, nextCursor };
  }

  async findBySlug(communitySlug: string) {
    const community = await this.prisma.community.findUnique({
      where: { slug: communitySlug },
      select: {
        id: true, slug: true, name: true, description: true, isPublic: true, memberCount: true, postCount: true, createdBy: true, createdAt: true, deletedAt: true,
        parent: { select: { id: true, slug: true, name: true } },
        children: { where: { deletedAt: null }, select: { id: true, slug: true, name: true, postCount: true }, orderBy: { name: 'asc' } },
      },
    });

    if (!community || community.deletedAt) throw new NotFoundException('Community not found');
    return community;
  }

  // Member counts change only when membership actually changes (idempotent join/leave).
  async join(communityId: string, userId: string) {
    const community = await this.prisma.community.findFirst({ where: { id: communityId, deletedAt: null }, select: { id: true, isPublic: true } });
    if (!community) throw new NotFoundException('Community not found');
    if (!community.isPublic) throw new ForbiddenException('This community is private. Join with an invite link.');
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.communityMember.findUnique({ where: { communityId_userId: { communityId, userId } }, select: { id: true } });
      if (existing) return { joined: true };
      await tx.communityMember.create({ data: { communityId, userId, role: 'MEMBER' } });
      await tx.community.update({ where: { id: communityId }, data: { memberCount: { increment: 1 } } });
      return { joined: true };
    });
  }

  async leave(communityId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.communityMember.deleteMany({ where: { communityId, userId } });
      if (count) await tx.community.update({ where: { id: communityId }, data: { memberCount: { decrement: count } } });
      return { joined: false };
    });
  }

  async myMemberships(userId: string) {
    const rows = await this.prisma.communityMember.findMany({ where: { userId }, select: { communityId: true } });
    return { communityIds: rows.map((r) => r.communityId) };
  }

  async update(id: string, dto: Record<string, unknown>, userId: string) {
    const community = await this.prisma.community.findUnique({
      where: { id },
      select: { createdBy: true },
    });

    if (!community || (community.createdBy !== userId && !(await this.isAdmin(userId)))) {
      throw new BadRequestException('Not authorized');
    }

    const updateData: Record<string, unknown> = {};
    if (dto.name) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.isPublic !== undefined) updateData.isPublic = dto.isPublic;

    return this.prisma.community.update({
      where: { id },
      data: updateData,
      select: { id: true, slug: true, name: true },
    });
  }

  // Only existing members can invite. Invites expire after 7 days.
  async createInvite(communityId: string, userId: string) {
    const membership = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      select: { id: true },
    });
    if (!membership) throw new ForbiddenException('Only members can invite');

    const token = randomBytes(16).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    await this.prisma.communityInvite.create({
      data: { communityId, token, createdBy: userId, expiresAt },
    });
    return { token, expiresAt };
  }

  // Private communities: anyone can ask to join; moderators decide.
  async requestJoin(communityId: string, userId: string) {
    const community = await this.prisma.community.findFirst({
      where: { id: communityId, deletedAt: null },
      select: { isPublic: true, name: true, slug: true, createdBy: true },
    });
    if (!community) throw new NotFoundException('Community not found');
    if (community.isPublic) throw new BadRequestException('This community is public. Join it directly.');
    const member = await this.prisma.communityMember.findUnique({ where: { communityId_userId: { communityId, userId } }, select: { id: true } });
    if (member) return { status: 'MEMBER' };

    const previous = await this.prisma.communityJoinRequest.findUnique({
      where: { communityId_userId: { communityId, userId } },
      select: { status: true, decidedAt: true },
    });
    // Already waiting: do not alert the moderators a second time.
    if (previous?.status === 'PENDING') return { status: 'PENDING' };
    // A declined person waits before asking again.
    if (previous?.status === 'DECLINED' && previous.decidedAt) {
      const waitMs = JOIN_RETRY_AFTER_DAYS * 24 * 60 * 60 * 1000 - (Date.now() - previous.decidedAt.getTime());
      if (waitMs > 0) {
        throw new BadRequestException(`Your earlier request was declined. You can ask again in ${Math.ceil(waitMs / (24 * 60 * 60 * 1000))} day(s).`);
      }
    }

    await this.prisma.communityJoinRequest.upsert({
      where: { communityId_userId: { communityId, userId } },
      create: { communityId, userId, status: 'PENDING' },
      update: { status: 'PENDING', decidedAt: null },
    });

    // Tell the owner and the moderators that someone is waiting.
    const [requester, mods] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { username: true } }),
      this.prisma.communityMember.findMany({ where: { communityId, role: 'MODERATOR' }, select: { userId: true, user: { select: { email: true } } } }),
    ]);
    const owner = await this.prisma.user.findUnique({ where: { id: community.createdBy }, select: { id: true, email: true } });
    const people = new Map<string, string | null>();
    if (owner) people.set(owner.id, owner.email);
    for (const m of mods) people.set(m.userId, m.user.email);
    people.delete(userId);
    for (const [id, email] of people) {
      void noticeUser({
        userId: id,
        email,
        title: `New join request for ${community.name}`,
        body: `@${requester?.username ?? 'someone'} asked to join ${community.name}. Open the community to approve or decline.`,
        link: `/c/${community.slug}`,
      });
    }
    return { status: 'PENDING' };
  }

  async listJoinRequests(communityId: string, userId: string) {
    const { membership, canManage } = await this.loadActor(communityId, userId);
    if (!canManage && membership?.role !== 'MODERATOR') throw new ForbiddenException('Only moderators can view requests');
    const rows = await this.prisma.communityJoinRequest.findMany({
      where: { communityId, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: { id: true, createdAt: true, user: { select: { id: true, username: true, displayName: true } } },
    });
    return { data: rows };
  }

  async decideJoinRequest(communityId: string, requestId: string, approve: boolean, userId: string) {
    const { membership, canManage } = await this.loadActor(communityId, userId);
    if (!canManage && membership?.role !== 'MODERATOR') throw new ForbiddenException('Only moderators can decide requests');
    const request = await this.prisma.communityJoinRequest.findFirst({
      where: { id: requestId, communityId, status: 'PENDING' },
      select: { id: true, userId: true, community: { select: { name: true, slug: true } }, user: { select: { email: true } } },
    });
    if (!request) throw new NotFoundException('Request not found');

    const result = await this.prisma.$transaction(async (tx) => {
      if (approve) {
        const existing = await tx.communityMember.findUnique({ where: { communityId_userId: { communityId, userId: request.userId } }, select: { id: true } });
        if (!existing) {
          await tx.communityMember.create({ data: { communityId, userId: request.userId, role: 'MEMBER' } });
          await tx.community.update({ where: { id: communityId }, data: { memberCount: { increment: 1 } } });
        }
      }
      await tx.communityJoinRequest.update({
        where: { id: request.id },
        data: { status: approve ? 'APPROVED' : 'DECLINED', decidedAt: new Date() },
      });
      return { status: approve ? 'APPROVED' : 'DECLINED' };
    });
    // Tell the requester the outcome.
    void noticeUser({
      userId: request.userId,
      email: request.user.email,
      title: approve ? `You joined ${request.community.name}` : `Join request declined`,
      body: approve
        ? `Your request to join ${request.community.name} was approved.`
        : `Your request to join ${request.community.name} was declined. You can ask again after ${JOIN_RETRY_AFTER_DAYS} days.`,
      link: `/c/${request.community.slug}`,
    });
    return result;
  }

  // Active (not revoked, not expired) invite links. Members only.
  async listInvites(communityId: string, userId: string) {
    const membership = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      select: { id: true },
    });
    if (!membership) throw new ForbiddenException('Only members can view invites');
    const rows = await this.prisma.communityInvite.findMany({
      where: { communityId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, token: true, expiresAt: true, uses: true, maxUses: true, createdBy: true, creator: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { data: rows.map((r) => ({ id: r.id, token: r.token, expiresAt: r.expiresAt, uses: r.uses, maxUses: r.maxUses, createdBy: r.createdBy, creatorUsername: r.creator.username })) };
  }

  // The link's creator, the community creator, or an admin can revoke it.
  async revokeInvite(communityId: string, inviteId: string, userId: string) {
    const { canManage } = await this.loadActor(communityId, userId);
    const invite = await this.prisma.communityInvite.findFirst({
      where: { id: inviteId, communityId },
      select: { id: true, createdBy: true, revokedAt: true },
    });
    if (!invite) throw new NotFoundException('Invite not found');
    if (invite.createdBy !== userId && !canManage) throw new ForbiddenException('Not allowed to revoke this invite');
    if (!invite.revokedAt) await this.prisma.communityInvite.update({ where: { id: inviteId }, data: { revokedAt: new Date() } });
    return { revoked: true };
  }

  // Public preview: safe fields only, no membership info.
  async previewInvite(token: string) {
    const invite = await this.prisma.communityInvite.findUnique({
      where: { token },
      select: {
        expiresAt: true,
        revokedAt: true,
        uses: true,
        maxUses: true,
        community: { select: { slug: true, name: true, description: true, memberCount: true, deletedAt: true } },
      },
    });
    if (!invite) throw new NotFoundException('Invite not found');

    const valid = this.isInviteUsable(invite) && !invite.community.deletedAt;
    return {
      valid,
      community: { slug: invite.community.slug, name: invite.community.name, description: invite.community.description, memberCount: invite.community.memberCount },
    };
  }

  // Accepting an invite joins the community even when it is private.
  async acceptInvite(token: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const invite = await tx.communityInvite.findUnique({
        where: { token },
        select: { id: true, communityId: true, expiresAt: true, revokedAt: true, uses: true, maxUses: true, community: { select: { slug: true, deletedAt: true } } },
      });
      if (!invite || invite.community.deletedAt) throw new NotFoundException('Invite not found');
      if (!this.isInviteUsable(invite)) throw new BadRequestException('Invite is expired or no longer valid');

      const existing = await tx.communityMember.findUnique({
        where: { communityId_userId: { communityId: invite.communityId, userId } },
        select: { id: true },
      });
      if (existing) return { joined: true, slug: invite.community.slug };

      await tx.communityMember.create({ data: { communityId: invite.communityId, userId, role: 'MEMBER' } });
      await tx.community.update({ where: { id: invite.communityId }, data: { memberCount: { increment: 1 } } });
      await tx.communityInvite.update({ where: { id: invite.id }, data: { uses: { increment: 1 } } });
      return { joined: true, slug: invite.community.slug };
    });
  }

  private isInviteUsable(invite: { expiresAt: Date; revokedAt: Date | null; uses: number; maxUses: number | null }): boolean {
    if (invite.revokedAt) return false;
    if (invite.expiresAt.getTime() <= Date.now()) return false;
    if (invite.maxUses !== null && invite.uses >= invite.maxUses) return false;
    return true;
  }

  async listMembers(communityId: string) {
    const community = await this.prisma.community.findFirst({
      where: { id: communityId, deletedAt: null },
      select: { createdBy: true },
    });
    if (!community) throw new NotFoundException('Community not found');
    const rows = await this.prisma.communityMember.findMany({
      where: { communityId },
      select: { role: true, joinedAt: true, user: { select: { id: true, username: true, displayName: true } } },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
      take: 200,
    });
    return {
      creatorId: community.createdBy,
      data: rows.map((r) => ({ role: r.role, joinedAt: r.joinedAt, user: r.user })),
    };
  }

  // Creator and site admins manage moderators; moderators may remove plain members.
  async myRole(communityId: string, userId: string) {
    const { community, membership, canManage } = await this.loadActor(communityId, userId);
    return {
      role: membership?.role ?? null,
      isCreator: community.createdBy === userId,
      canManage,
    };
  }

  async setMemberRole(communityId: string, targetUserId: string, role: string, actorId: string) {
    if (role !== 'MODERATOR' && role !== 'MEMBER') throw new BadRequestException('Role must be MODERATOR or MEMBER');
    const { community, canManage } = await this.loadActor(communityId, actorId);
    if (!canManage) throw new ForbiddenException('Only the creator or an admin can change roles');
    if (community.createdBy === targetUserId) throw new BadRequestException('The creator’s role cannot be changed');

    const target = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId: targetUserId } },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Member not found');

    await this.prisma.communityMember.update({ where: { id: target.id }, data: { role } });
    return { userId: targetUserId, role };
  }

  async removeMember(communityId: string, targetUserId: string, actorId: string) {
    if (targetUserId === actorId) return this.leave(communityId, actorId);

    const { community, membership, canManage } = await this.loadActor(communityId, actorId);
    if (community.createdBy === targetUserId) throw new BadRequestException('The creator cannot be removed');
    const target = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId: targetUserId } },
      select: { role: true },
    });
    if (!target) throw new NotFoundException('Member not found');

    const moderatorRemovingMember = membership?.role === 'MODERATOR' && target.role === 'MEMBER';
    if (!canManage && !moderatorRemovingMember) throw new ForbiddenException('Not allowed to remove this member');

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.communityMember.deleteMany({ where: { communityId, userId: targetUserId } });
      if (count) await tx.community.update({ where: { id: communityId }, data: { memberCount: { decrement: count } } });
      return { removed: true };
    });
  }

  private async loadActor(communityId: string, userId: string) {
    const community = await this.prisma.community.findFirst({
      where: { id: communityId, deletedAt: null },
      select: { id: true, createdBy: true },
    });
    if (!community) throw new NotFoundException('Community not found');
    const membership = await this.prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId, userId } },
      select: { role: true },
    });
    const canManage = community.createdBy === userId || (await this.isAdmin(userId));
    return { community, membership, canManage };
  }

  private async isAdmin(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    return isAdminRole(user?.role);
  }
}
