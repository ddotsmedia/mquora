import { Body, Controller, Delete, Get, Header, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { AdminGuard } from '../guards/admin.guard';
import { ModeratorGuard } from '../guards/moderator.guard';
import { AdminService, Actor } from './admin.service';
import {
  AnnouncementDto,
  SavedViewDto,
  StaffNoteDto,
  BadgeCreateDto,
  BadgeUserDto,
  DeleteUserDto,
  SettingDto,
  AssignDto,
  BulkContentDto,
  BulkUsersDto,
  AuditQueryDto,
  BulkActionDto,
  CommunityCreateDto,
  CommunityUpdateDto,
  SearchPageQueryDto,
  TagCreateDto,
  TagUpdateDto,
  BanDto,
  ContentQueryDto,
  DaysQueryDto,
  FlagDto,
  NoteDto,
  PageQueryDto,
  WarnDto,
  ReportsQueryDto,
  ResolveDto,
  RoleDto, VerifyDto,
  UsersQueryDto,
} from './admin.dto';

// All routes require JWT. Sensitive routes require AdminGuard (ADMIN only).
// Content-moderation routes use ModeratorGuard (ADMIN + COMMUNITY_MODERATOR).
@Controller('api/v1/admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  private actor(req: { user: Actor }): Actor {
    return { id: req.user.id, role: req.user.role };
  }

  @Get('stats')
  getStats() {
    return this.admin.getStats();
  }

  @Get('insights/search')
  getSearchInsights() {
    return this.admin.getSearchInsights();
  }

  @Get('insights/retention')
  getRetention() {
    return this.admin.getRetention();
  }

  @Get('insights/reports')
  getReportAnalytics(@Query() q: DaysQueryDto) {
    return this.admin.getReportAnalytics(q.days);
  }

  @Get('insights/weekly')
  getWeeklySummary() {
    return this.admin.getWeeklySummary();
  }

  @Get('dashboard')
  getDashboard(@Query() q: DaysQueryDto) {
    return this.admin.getDashboard(q.days);
  }

  @Get('timeseries')
  getTimeseries(@Query() q: DaysQueryDto) {
    return this.admin.getTimeseries(q.days);
  }

  @Get('users')
  getUsers(@Query() q: UsersQueryDto) {
    return this.admin.getUsers({ q: q.q, role: q.role, page: q.page, limit: q.limit, pending: q.pending === 'true' });
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Get('pending')
  getPending(@Query('limit') limitRaw?: string) {
    // The page asks for more with a bigger limit (20 by default, 100 at most).
    const limit = Math.min(Math.max(parseInt(limitRaw ?? '', 10) || 20, 1), 100);
    return Promise.all([
      this.admin.getUsers({ pending: true, limit }),
      this.admin.getContent({ status: 'PENDING_REVIEW' as any, limit }),
    ]).then(([users, posts]) => ({ users: users.data, userTotal: users.total, posts: posts.data, postTotal: posts.total }));
  }

  @Get('badges')
  getBadges(@Req() req: { user: Actor }) {
    return this.admin.getBadges(this.actor(req));
  }

  @Post('badges')
  createBadge(@Req() req: { user: Actor }, @Body() dto: BadgeCreateDto) {
    return this.admin.createBadge(this.actor(req), dto);
  }

  @Post('badges/:id/award')
  awardBadge(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: BadgeUserDto) {
    return this.admin.awardBadge(this.actor(req), id, dto.username);
  }

  @Post('badges/:id/revoke')
  revokeBadge(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: BadgeUserDto) {
    return this.admin.revokeBadge(this.actor(req), id, dto.username);
  }

  @Get('seo')
  getSeo(@Req() req: { user: Actor }) {
    return this.admin.getSeoReport(this.actor(req));
  }

  @Get('settings')
  getSettings(@Req() req: { user: Actor }) {
    return this.admin.getSettings(this.actor(req));
  }

  @Patch('settings')
  setSetting(@Req() req: { user: Actor }, @Body() dto: SettingDto) {
    return this.admin.setSetting(this.actor(req), dto.key, dto.value);
  }

  @Get('export/:kind')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="askvyo-export.csv"')
  exportCsv(@Req() req: { user: Actor }, @Param('kind') kind: string) {
    if (kind !== 'posts' && kind !== 'reports' && kind !== 'audit' && kind !== 'summary') throw new NotFoundException('Unknown export');
    return this.admin.exportCsv(this.actor(req), kind);
  }

  @Post('users/:id/delete')
  deleteUser(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: DeleteUserDto) {
    return this.admin.deleteUser(this.actor(req), id, dto.removeContent);
  }

  @Get('moderators')
  getModerators(@Req() req: { user: Actor }, @Query() q: DaysQueryDto) {
    return this.admin.getModeratorActivity(this.actor(req), q.days);
  }

  @Get('spam')
  getSpam(@Req() req: { user: Actor }) {
    return this.admin.getSpamCandidates(this.actor(req));
  }

  @Post('users/bulk')
  bulkUsers(@Req() req: { user: Actor }, @Body() dto: BulkUsersDto) {
    return this.admin.bulkUsers(this.actor(req), dto.ids, dto.action, { days: dto.days, reason: dto.reason });
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('content/bulk')
  bulkContent(@Req() req: { user: Actor }, @Body() dto: BulkContentDto) {
    return this.admin.bulkContent(this.actor(req), dto.ids, dto.action);
  }

  // Declared before users/:id so "export" is not treated as an id.
  @Get('users/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="askvyo-users.csv"')
  exportUsers(@Req() req: { user: Actor }) {
    return this.admin.exportUsersCsv(this.actor(req));
  }

  @Get('account/activity')
  getMyActivity(@Req() req: { user: Actor }) {
    return this.admin.getMyActivity(this.actor(req));
  }

  @Get('security')
  getSecurity(@Req() req: { user: Actor }) {
    return this.admin.getSecurityOverview(this.actor(req));
  }

  @Post('users/:id/reset-2fa')
  resetTwoFactor(@Param('id') id: string, @Req() req: { user: Actor }) {
    return this.admin.resetTwoFactor(this.actor(req), id);
  }

  @Post('users/:id/revoke-sessions')
  revokeSessions(@Param('id') id: string, @Req() req: { user: Actor }) {
    return this.admin.revokeUserSessions(this.actor(req), id);
  }

  @Get('team')
  getTeam(@Req() req: { user: Actor }) {
    return this.admin.getTeam(this.actor(req));
  }

  @Get('role-history')
  getRoleHistory(@Req() req: { user: Actor }, @Query() q: PageQueryDto) {
    return this.admin.getRoleHistory(this.actor(req), { page: q.page, limit: q.limit });
  }

  @Post('users/:id/note')
  addNote(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: NoteDto) {
    return this.admin.addUserNote(this.actor(req), id, dto.note);
  }

  @Post('users/:id/warn')
  warn(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: WarnDto) {
    return this.admin.warnUser(this.actor(req), id, dto.reason);
  }

  @Get('users/:id')
  getUser(@Param('id') id: string) {
    return this.admin.getUserDetail(id);
  }

  @Post('users/:id/ban')
  banUser(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: BanDto) {
    return this.admin.banUser(this.actor(req), id, dto.days, dto.reason);
  }

  @Post('users/:id/unban')
  unbanUser(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.unbanUser(this.actor(req), id);
  }

  @Post('users/:id/role')
  changeUserRole(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: RoleDto) {
    return this.admin.changeUserRole(this.actor(req), id, dto.role as UserRole);
  }

  @Post('users/:id/verify')
  setVerified(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: VerifyDto) {
    return this.admin.setVerified(this.actor(req), id, dto.verified);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Get('content')
  getContent(@Query() q: ContentQueryDto) {
    return this.admin.getContent({ filter: q.filter, status: q.status, q: q.q, page: q.page, limit: q.limit });
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('content/:id/remove')
  removeContent(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.setPostStatus(this.actor(req), id, 'REMOVED');
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('content/:id/restore')
  restoreContent(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.setPostStatus(this.actor(req), id, 'PUBLISHED');
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Delete('content/:id')
  deleteContent(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.setPostStatus(this.actor(req), id, 'REMOVED');
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Get('reports')
  getReports(@Req() req: { user: Actor }, @Query() q: ReportsQueryDto) {
    return this.admin.getReports({ status: q.status, reason: q.reason, assignee: q.assignee, actorId: req.user.id, page: q.page, limit: q.limit });
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('reports/:id/assign')
  assignReport(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: AssignDto) {
    return this.admin.assignReport(this.actor(req), id, dto.assigneeId ?? null);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('reports/:id/resolve')
  resolveReport(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: ResolveDto) {
    return this.admin.resolveReport(this.actor(req), id, dto.action);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('reports/bulk-action')
  bulkActionReports(@Req() req: { user: Actor }, @Body() dto: BulkActionDto) {
    return this.admin.bulkResolveReports(this.actor(req), dto.ids, dto.action);
  }

  @Get('communities')
  getCommunities(@Query() q: SearchPageQueryDto) {
    return this.admin.getCommunities({ q: q.q, page: q.page, limit: q.limit });
  }

  // Declared before communities/:id routes.
  @Post('communities/starter')
  createStarterCommunities(@Req() req: { user: Actor }) {
    return this.admin.createStarterCommunities(this.actor(req));
  }

  @Post('communities')
  createCommunity(@Req() req: { user: Actor }, @Body() dto: CommunityCreateDto) {
    return this.admin.createCommunity(this.actor(req), dto);
  }

  @Patch('communities/:id')
  updateCommunity(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: CommunityUpdateDto) {
    return this.admin.updateCommunity(this.actor(req), id, dto);
  }

  @Delete('communities/:id')
  deleteCommunity(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.deleteCommunity(this.actor(req), id);
  }

  @Get('tags')
  getTags(@Query() q: SearchPageQueryDto) {
    return this.admin.getTags({ q: q.q, page: q.page, limit: q.limit });
  }

  @Post('tags')
  createTag(@Req() req: { user: Actor }, @Body() dto: TagCreateDto) {
    return this.admin.createTag(this.actor(req), dto);
  }

  @Patch('tags/:id')
  renameTag(@Req() req: { user: Actor }, @Param('id') id: string, @Body() dto: TagUpdateDto) {
    return this.admin.renameTag(this.actor(req), id, dto.name);
  }

  @Delete('tags/:id')
  deleteTag(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.deleteTag(this.actor(req), id);
  }

  @Get('announcements')
  getAnnouncements() {
    return this.admin.getAnnouncements();
  }

  @Post('announcements')
  sendAnnouncement(@Req() req: { user: Actor }, @Body() dto: AnnouncementDto) {
    return this.admin.sendAnnouncement(this.actor(req), dto);
  }

  @Get('announcements/scheduled')
  getScheduledAnnouncements() {
    return this.admin.getScheduledAnnouncements();
  }

  @Post('announcements/:id/cancel')
  cancelAnnouncement(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.cancelScheduledAnnouncement(this.actor(req), id);
  }

  @Get('views')
  getViews(@Req() req: { user: Actor }) {
    return this.admin.getSavedViews(this.actor(req));
  }

  @Post('views')
  saveView(@Req() req: { user: Actor }, @Body() dto: SavedViewDto) {
    return this.admin.saveView(this.actor(req), dto);
  }

  @Post('views/:id/delete')
  deleteView(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.deleteView(this.actor(req), id);
  }

  @Get('notes')
  getNotes() {
    return this.admin.getStaffNotes();
  }

  @Post('notes')
  addShiftNote(@Req() req: { user: Actor }, @Body() dto: StaffNoteDto) {
    return this.admin.addStaffNote(this.actor(req), dto.text);
  }

  @Post('notes/:id/toggle')
  toggleNote(@Param('id') id: string) {
    return this.admin.toggleStaffNote(id);
  }

  @Post('notes/:id/delete')
  deleteNote(@Param('id') id: string) {
    return this.admin.deleteStaffNote(id);
  }

  @Get('system')
  getSystem() {
    return this.admin.getSystemHealth();
  }

  @Get('audit-log')
  getAuditLog(@Query() q: AuditQueryDto) {
    return this.admin.getAuditLog({ action: q.action, page: q.page, limit: q.limit });
  }

  @Get('queues')
  getQueues() {
    return this.admin.getQueueStats();
  }

  @Get('flags')
  getFlags() {
    return this.admin.getFeatureFlags();
  }

  @Patch('flags')
  async setFlag(@Req() req: { user: Actor }, @Body() dto: FlagDto) {
    await this.admin.setFeatureFlag(this.actor(req), dto.key, dto.enabled);
    return { success: true };
  }

  @Get('insights/top-views')
  getTopViews() {
    return this.admin.getTopViews();
  }

  @Get('insights/zero-results')
  getZeroResults() {
    return this.admin.getZeroResultSearches();
  }

  @Get('analytics')
  getAnalytics() {
    return this.admin.getAnalytics();
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Get('analytics/extended')
  getExtendedAnalytics() {
    return this.admin.getExtendedAnalytics();
  }

  // ── Admin notifications ────────────────────────────────────────────────────

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Get('notifications')
  getAdminNotifications(@Query('unreadOnly') unreadOnly?: string) {
    return this.admin.getAdminNotifications(unreadOnly === 'true');
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('notifications/:id/read')
  markAdminNotificationRead(@Param('id') id: string) {
    return this.admin.markAdminNotificationRead(id);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('notifications/read-all')
  markAllAdminNotificationsRead() {
    return this.admin.markAllAdminNotificationsRead();
  }

  // ── Approval endpoints ─────────────────────────────────────────────────────

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('users/:id/approve')
  approveUser(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.approveUser(this.actor(req), id);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('users/:id/reject')
  rejectUser(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.rejectUser(this.actor(req), id);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('content/:id/approve')
  approveContent(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.approveContent(this.actor(req), id);
  }

  // ── Duplicate question management ──────────────────────────────────────────

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Get('duplicates')
  listDuplicates(@Query('status') status?: string) {
    return this.admin.listDuplicateCandidates(status || 'PENDING');
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('duplicates/:id/dismiss')
  dismissDuplicate(@Req() req: { user: Actor }, @Param('id') id: string) {
    return this.admin.dismissDuplicate(this.actor(req), id);
  }

  @UseGuards(JwtAuthGuard, ModeratorGuard)
  @Post('questions/merge')
  mergeQuestions(@Req() req: { user: Actor }, @Body() body: { sourcePostId: string; targetPostId: string }) {
    return this.admin.mergeQuestions(this.actor(req), body.sourcePostId, body.targetPostId);
  }
}
