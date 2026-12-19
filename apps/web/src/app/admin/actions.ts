'use server';

import { revalidatePath } from 'next/cache';
import { adminFetch, AdminApiError } from '@/lib/admin-server';

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

// Runs an admin mutation. Expected API errors become a message for the UI;
// anything else (including redirects on an expired session) is rethrown.
async function run(task: () => Promise<unknown>, success: string, paths: string[]): Promise<ActionResult> {
  try {
    await task();
  } catch (err) {
    if (err instanceof AdminApiError) return { ok: false, message: err.message };
    throw err;
  }
  for (const p of paths) revalidatePath(p, 'page');
  return { ok: true, message: success };
}

export async function banUserAction(userId: string, days: number, reason?: string): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/ban`, { method: 'POST', body: { days, reason: reason?.trim() || undefined } }),
    days === 0 ? 'User banned permanently' : `User banned for ${days} day(s)`,
    ['/admin/users', `/admin/users/${userId}`, '/admin/dashboard'],
  );
}

export async function unbanUserAction(userId: string): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/unban`, { method: 'POST' }),
    'Ban lifted',
    ['/admin/users', `/admin/users/${userId}`, '/admin/dashboard'],
  );
}

export async function changeRoleAction(userId: string, role: string): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/role`, { method: 'POST', body: { role } }),
    `Role changed to ${role.replace(/_/g, ' ').toLowerCase()}`,
    ['/admin/users', `/admin/users/${userId}`],
  );
}

export async function setVerifiedAction(userId: string, verified: boolean): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/verify`, { method: 'POST', body: { verified } }),
    verified ? 'User verified' : 'Verification removed',
    ['/admin/users', `/admin/users/${userId}`],
  );
}

export async function createStarterCommunitiesAction(): Promise<ActionResult> {
  try {
    const r = await adminFetch<{ created: number; skipped: number }>('/communities/starter', { method: 'POST' });
    revalidatePath('/admin/communities', 'page');
    revalidatePath('/admin/dashboard', 'page');
    return { ok: true, message: r.created ? `Created ${r.created} communities` : 'Starter communities already exist' };
  } catch (err) {
    if (err instanceof AdminApiError) return { ok: false, message: err.message };
    throw err;
  }
}

export async function setPostStatusAction(postId: string, status: 'REMOVED' | 'PUBLISHED'): Promise<ActionResult> {
  const path = status === 'REMOVED' ? 'remove' : 'restore';
  return run(
    () => adminFetch(`/content/${postId}/${path}`, { method: 'POST' }),
    status === 'REMOVED' ? 'Post removed' : 'Post restored',
    ['/admin/content', '/admin/moderation', '/admin/dashboard'],
  );
}

export async function resolveReportAction(
  reportId: string,
  action: 'DISMISS' | 'REMOVE' | 'WARN',
): Promise<ActionResult> {
  const messages = { DISMISS: 'Report dismissed', REMOVE: 'Content removed and report resolved', WARN: 'Report resolved with warning' };
  return run(
    () => adminFetch(`/reports/${reportId}/resolve`, { method: 'POST', body: { action } }),
    messages[action],
    ['/admin/moderation', '/admin/dashboard', '/admin/audit'],
  );
}

export async function setFlagAction(key: string, enabled: boolean): Promise<ActionResult> {
  return run(
    () => adminFetch('/flags', { method: 'PATCH', body: { key, enabled } }),
    `${key} ${enabled ? 'enabled' : 'disabled'}`,
    ['/admin/config', '/admin/audit'],
  );
}

// ---------- communities ----------

export type CommunityInput = { name: string; slug: string; description?: string; isPublic: boolean; parentId?: string };

export async function createCommunityAction(input: CommunityInput): Promise<ActionResult> {
  return run(
    () => adminFetch('/communities', { method: 'POST', body: input }),
    `Community "${input.name}" created`,
    ['/admin/communities', '/admin/dashboard'],
  );
}

export async function updateCommunityAction(id: string, input: Partial<Omit<CommunityInput, 'slug'>>): Promise<ActionResult> {
  return run(() => adminFetch(`/communities/${id}`, { method: 'PATCH', body: input }), 'Community updated', ['/admin/communities']);
}

export async function deleteCommunityAction(id: string): Promise<ActionResult> {
  return run(() => adminFetch(`/communities/${id}`, { method: 'DELETE' }), 'Community deleted', ['/admin/communities', '/admin/dashboard']);
}

// ---------- tags ----------

export async function createTagAction(name: string, slug: string): Promise<ActionResult> {
  return run(() => adminFetch('/tags', { method: 'POST', body: { name, slug } }), `Tag "${name}" created`, ['/admin/tags']);
}

export async function renameTagAction(id: string, name: string): Promise<ActionResult> {
  return run(() => adminFetch(`/tags/${id}`, { method: 'PATCH', body: { name } }), 'Tag renamed', ['/admin/tags']);
}

export async function deleteTagAction(id: string): Promise<ActionResult> {
  return run(() => adminFetch(`/tags/${id}`, { method: 'DELETE' }), 'Tag deleted', ['/admin/tags']);
}

// ---------- announcements ----------

export type AnnouncementInput = { title: string; body: string; link?: string; audience: 'ALL' | 'STAFF' | 'COMMUNITY'; communityId?: string; sendAt?: string };

export async function sendAnnouncementAction(input: AnnouncementInput): Promise<ActionResult> {
  try {
    const res = await adminFetch<{ recipients: number; scheduled?: boolean; sendAt?: string }>('/announcements', { method: 'POST', body: input });
    revalidatePath('/admin/announcements', 'page');
    revalidatePath('/admin/audit', 'page');
    if (res.scheduled) return { ok: true, message: `Scheduled for ${new Date(res.sendAt ?? input.sendAt ?? '').toLocaleString('en-GB', { timeZone: 'Asia/Dubai' })} (Gulf time)` };
    return { ok: true, message: `Announcement sent to ${res.recipients.toLocaleString()} user(s)` };
  } catch (err) {
    if (err instanceof AdminApiError) return { ok: false, message: err.message };
    throw err;
  }
}

export async function createBadgeAction(name: string, description: string): Promise<ActionResult> {
  return run(
    () => adminFetch('/badges', { method: 'POST', body: { name, description: description || undefined } }),
    `Badge "${name}" created`,
    ['/admin/badges'],
  );
}

export async function awardBadgeAction(badgeId: string, username: string): Promise<ActionResult> {
  return run(() => adminFetch(`/badges/${badgeId}/award`, { method: 'POST', body: { username } }), 'Badge awarded', ['/admin/badges']);
}

export async function revokeBadgeAction(badgeId: string, username: string): Promise<ActionResult> {
  return run(() => adminFetch(`/badges/${badgeId}/revoke`, { method: 'POST', body: { username } }), 'Badge removed', ['/admin/badges']);
}

export async function setSettingAction(key: string, value: boolean | number): Promise<ActionResult> {
  return run(
    () => adminFetch('/settings', { method: 'PATCH', body: { key, value } }),
    'Setting saved',
    ['/admin/settings'],
  );
}

export async function deleteUserAction(userId: string, removeContent: boolean): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/delete`, { method: 'POST', body: { removeContent } }),
    'Account deleted',
    ['/admin/users', `/admin/users/${userId}`, '/admin/dashboard'],
  );
}

type BulkResult = { processed: number; failed: { id: string; reason: string }[] };

function bulkMessage(r: BulkResult, verb: string) {
  return r.failed.length ? `${verb} ${r.processed}; ${r.failed.length} skipped (${r.failed[0].reason})` : `${verb} ${r.processed}`;
}

async function runBulk(task: () => Promise<BulkResult>, verb: string, paths: string[]): Promise<ActionResult> {
  let r: BulkResult;
  try {
    r = await task();
  } catch (err) {
    if (err instanceof AdminApiError) return { ok: false, message: err.message };
    throw err;
  }
  for (const p of paths) revalidatePath(p, 'page');
  return r.processed ? { ok: true, message: bulkMessage(r, verb) } : { ok: false, message: bulkMessage(r, verb) };
}

export async function bulkUsersAction(
  action: 'BAN' | 'UNBAN' | 'VERIFY' | 'APPROVE',
  ids: string[],
  opts: { days?: number; reason?: string } = {},
): Promise<ActionResult> {
  return runBulk(
    () => adminFetch<BulkResult>('/users/bulk', { method: 'POST', body: { ids, action, days: opts.days, reason: opts.reason?.trim() || undefined } }),
    'Updated',
    ['/admin/users', '/admin/spam', '/admin/pending', '/admin/dashboard'],
  );
}

export async function bulkContentAction(action: 'REMOVE' | 'RESTORE', ids: string[]): Promise<ActionResult> {
  return runBulk(
    () => adminFetch<BulkResult>('/content/bulk', { method: 'POST', body: { ids, action } }),
    action === 'REMOVE' ? 'Removed' : 'Restored',
    ['/admin/content', '/admin/moderation', '/admin/dashboard'],
  );
}

export async function bulkReportsAction(action: 'DISMISS' | 'REMOVE' | 'WARN', ids: string[]): Promise<ActionResult> {
  return run(
    () => adminFetch('/reports/bulk-action', { method: 'POST', body: { ids, action } }),
    `Resolved ${ids.length} report(s)`,
    ['/admin/moderation', '/admin/dashboard', '/admin/content'],
  );
}

export async function assignReportAction(reportId: string, toMe: boolean, myId: string): Promise<ActionResult> {
  return run(
    () => adminFetch(`/reports/${reportId}/assign`, { method: 'POST', body: { assigneeId: toMe ? myId : null } }),
    toMe ? 'Report assigned to you' : 'Report released',
    ['/admin/moderation'],
  );
}

export async function addUserNoteAction(userId: string, note: string): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/note`, { method: 'POST', body: { note } }),
    'Note saved',
    [`/admin/users/${userId}`],
  );
}

export async function warnUserAction(userId: string, reason: string): Promise<ActionResult> {
  return run(
    () => adminFetch(`/users/${userId}/warn`, { method: 'POST', body: { reason } }),
    'Warning sent',
    [`/admin/users/${userId}`],
  );
}

export async function cancelAnnouncementAction(id: string): Promise<ActionResult> {
  return run(() => adminFetch(`/announcements/${id}/cancel`, { method: 'POST' }), 'Scheduled announcement cancelled', ['/admin/announcements']);
}

export type SavedView = { id: string; name: string; href: string };

export async function listViewsAction(): Promise<SavedView[]> {
  try {
    return (await adminFetch<{ data: SavedView[] }>('/views')).data;
  } catch (err) {
    if (err instanceof AdminApiError) return [];
    throw err;
  }
}

export async function saveViewAction(name: string, href: string): Promise<ActionResult> {
  return run(() => adminFetch('/views', { method: 'POST', body: { name, href } }), 'View saved', []);
}

export async function deleteViewAction(id: string): Promise<ActionResult> {
  return run(() => adminFetch(`/views/${id}/delete`, { method: 'POST' }), 'View removed', []);
}

export async function addNoteAction(text: string): Promise<ActionResult> {
  return run(() => adminFetch('/notes', { method: 'POST', body: { text } }), 'Note added', ['/admin/notes']);
}

export async function toggleNoteAction(id: string): Promise<ActionResult> {
  return run(() => adminFetch(`/notes/${id}/toggle`, { method: 'POST' }), 'Note updated', ['/admin/notes']);
}

export async function deleteNoteAction(id: string): Promise<ActionResult> {
  return run(() => adminFetch(`/notes/${id}/delete`, { method: 'POST' }), 'Note deleted', ['/admin/notes']);
}

export async function resetTwoFactorAction(userId: string): Promise<ActionResult> {
  return run(() => adminFetch(`/users/${userId}/reset-2fa`, { method: 'POST' }), 'Two-factor sign-in reset. They were signed out and can set it up again.', ['/admin/security', '/admin/team']);
}

export async function revokeSessionsAction(userId: string): Promise<ActionResult> {
  return run(() => adminFetch(`/users/${userId}/revoke-sessions`, { method: 'POST' }), 'Signed out of every device', ['/admin/security']);
}
