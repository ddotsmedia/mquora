'use client';

import { useEffect, useState, useCallback } from 'react';
import { getSession, useSession } from 'next-auth/react';
import { ApiError, apiFetch } from '@/lib/api';
import { CheckCircle, XCircle, User, FileText, Loader2, ExternalLink } from 'lucide-react';

interface PendingUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  createdAt: string;
}

interface PendingPost {
  id: string;
  title: string;
  language: string;
  status: string;
  createdAt: string;
  author: { username: string };
  community: { name: string } | null;
  seoSlug?: string;
}

export default function PendingPage() {
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [posts, setPosts] = useState<PendingPost[]>([]);
  const [userTotal, setUserTotal] = useState(0);
  const [postTotal, setPostTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [limit, setLimit] = useState(20);
  const [armed, setArmed] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pickedUsers, setPickedUsers] = useState<Set<string>>(new Set());
  const [pickedPosts, setPickedPosts] = useState<Set<string>>(new Set());
  const { data: session, status } = useSession();
  const token = session?.user?.accessToken;

  // Runs a call with the current token. If the API says the token is no longer good (401), asks the server for
  // a fresh session once and tries again, so a page left open for a while does not show a false "expired" notice.
  const withToken = useCallback(async <T,>(run: (tok: string) => Promise<T>): Promise<T> => {
    let tok = token;
    if (!tok) tok = (await getSession())?.user?.accessToken;
    if (!tok) throw new ApiError(401, 'No session');
    try {
      return await run(tok);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        const fresh = (await getSession())?.user?.accessToken;
        if (fresh && fresh !== tok) return run(fresh);
      }
      throw e;
    }
  }, [token]);

  const load = useCallback(async () => {
    // Wait until the session has resolved, then either load or show why we cannot.
    if (status === 'loading') return;
    setError(null);
    try {
      const data = await withToken((tok) => apiFetch<{ users: PendingUser[]; posts: PendingPost[]; userTotal: number; postTotal: number }>(
        `/api/v1/admin/pending?limit=${limit}`,
        { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(15000) },
      ));
      setUsers(data.users ?? []);
      setPosts(data.posts ?? []);
      setUserTotal(data.userTotal ?? 0);
      setPostTotal(data.postTotal ?? 0);
    } catch (e) {
      setError(
        e instanceof ApiError && (e.status === 401 || e.status === 403)
          ? 'Your admin session has expired. Sign out and sign in again.'
          : 'The waiting list could not be loaded. Check your connection and try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [withToken, status, limit]);

  useEffect(() => { load(); }, [load]);

  // An armed button disarms itself after a few seconds.
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(null), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const userPath = (id: string, action: 'approve' | 'reject') => `/api/v1/admin/users/${id}/${action}`;
  const postPath = (id: string, action: 'approve' | 'remove') => `/api/v1/admin/content/${id}/${action}`;
  const why = (e: unknown) =>
    e instanceof ApiError && (e.status === 401 || e.status === 403) ? 'Your session expired. Sign out and sign in again.' : 'It did not work. Try again.';

  // Reject and Remove ask for a second tap ("Sure?"). Approve and Publish run on the first tap.
  const arm = (key: string, run: () => void) => {
    if (armed !== key) { setArmed(key); return; }
    setArmed(null);
    run();
  };

  const runOne = async (id: string, path: string, done: string) => {
    setBusy(id);
    setNotice(null);
    try {
      await withToken((tok) => apiFetch(path, { method: 'POST', headers: { Authorization: `Bearer ${tok}` } }));
      setNotice({ ok: true, text: done });
    } catch (e) {
      setNotice({ ok: false, text: why(e) });
    }
    setBusy(null);
    setPickedUsers((p) => { const n = new Set(p); n.delete(id); return n; });
    setPickedPosts((p) => { const n = new Set(p); n.delete(id); return n; });
    load();
  };

  // Approves every ticked row one by one (each call is checked on its own) and reports how many failed.
  const runMany = async (ids: string[], path: (id: string) => string, label: string) => {
    setBusy('bulk');
    setNotice(null);
    let ok = 0;
    for (const id of ids) {
      try { await withToken((tok) => apiFetch(path(id), { method: 'POST', headers: { Authorization: `Bearer ${tok}` } })); ok++; } catch { /* counted below */ }
    }
    setBusy(null);
    setPickedUsers(new Set());
    setPickedPosts(new Set());
    setNotice({ ok: ok === ids.length, text: `${ok} of ${ids.length} ${label}${ok === ids.length ? '.' : '. The rest failed; try them again.'}` });
    load();
  };

  const toggle = (set: Set<string>, id: string) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); return n; };

  if (loading && users.length === 0 && posts.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)]">Waiting for Approval</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          New registrations and submitted questions/articles awaiting review.
        </p>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span>{error}</span>
          {token && (
            <button onClick={() => load()} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors">
              Retry
            </button>
          )}
        </div>
      )}

      {notice && (
        <div role="status" className={`rounded-xl border px-4 py-3 text-sm ${notice.ok ? 'border-green-300 bg-green-50 text-green-800 dark:bg-green-900/20 dark:text-green-300' : 'border-red-300 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300'}`}>
          {notice.text}
        </div>
      )}

      {/* Pending Users */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <User className="h-5 w-5 text-[var(--primary)]" />
          <h2 className="text-lg font-semibold text-[var(--text)]">New Registrations</h2>
          {userTotal > 0 && (
            <span className="rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              {userTotal}
            </span>
          )}
        </div>

        {users.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={pickedUsers.size === users.length} onChange={(e) => setPickedUsers(e.target.checked ? new Set(users.map((u) => u.id)) : new Set())} />
              Select all shown
            </label>
            {pickedUsers.size > 0 && (
              <button
                onClick={() => runMany([...pickedUsers], (id) => userPath(id, 'approve'), 'members approved')}
                disabled={busy === 'bulk'}
                className="rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                {`Approve selected (${pickedUsers.size})`}
              </button>
            )}
          </div>
        )}
        {users.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
            No pending registrations ✓
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <input type="checkbox" aria-label={`Select ${u.displayName}`} checked={pickedUsers.has(u.id)} onChange={() => setPickedUsers((p) => toggle(p, u.id))} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[var(--text)] truncate">{u.displayName}</p>
                  <p className="text-xs text-[var(--text-muted)]">@{u.username} · {u.email}</p>
                  <p className="text-xs text-[var(--text-muted)]">{new Date(u.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => runOne(u.id, userPath(u.id, 'approve'), `${u.displayName} approved.`)}
                    disabled={busy === u.id}
                    className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                  >
                    {busy === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle className="h-3 w-3" />}
                    Approve
                  </button>
                  <button
                    onClick={() => arm(`${u.id}:reject`, () => runOne(u.id, userPath(u.id, 'reject'), `${u.displayName} rejected.`))}
                    disabled={busy === u.id}
                    className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                  >
                    <XCircle className="h-3 w-3" />
                    {armed === `${u.id}:reject` ? 'Sure?' : 'Reject'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {users.length < userTotal && (
          <button onClick={() => setLimit((l) => l + 20)} className="mt-3 text-sm font-medium text-[var(--primary)] hover:underline">
            Show more ({userTotal - users.length} more)
          </button>
        )}
      </section>

      {/* Pending Posts */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <FileText className="h-5 w-5 text-[var(--primary)]" />
          <h2 className="text-lg font-semibold text-[var(--text)]">Pending Questions & Articles</h2>
          {postTotal > 0 && (
            <span className="rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              {postTotal}
            </span>
          )}
        </div>

        {posts.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={pickedPosts.size === posts.length} onChange={(e) => setPickedPosts(e.target.checked ? new Set(posts.map((p) => p.id)) : new Set())} />
              Select all shown
            </label>
            {pickedPosts.size > 0 && (
              <button
                onClick={() => runMany([...pickedPosts], (id) => postPath(id, 'approve'), 'posts published')}
                disabled={busy === 'bulk'}
                className="rounded-lg bg-green-600 px-3 py-1.5 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                {`Publish selected (${pickedPosts.size})`}
              </button>
            )}
          </div>
        )}
        {posts.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
            No pending posts ✓
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {posts.map((p) => (
              <div key={p.id} className="flex items-start justify-between gap-4 px-4 py-3">
                <input type="checkbox" aria-label={`Select ${p.title}`} className="mt-1" checked={pickedPosts.has(p.id)} onChange={() => setPickedPosts((x) => toggle(x, p.id))} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-[var(--text)] truncate">{p.title}</p>
                    {p.seoSlug && (
                      <a href={`/q/${p.seoSlug}`} target="_blank" rel="noopener noreferrer" className="shrink-0">
                        <ExternalLink className="h-3 w-3 text-[var(--text-muted)] hover:text-[var(--primary)]" />
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    by @{p.author.username}
                    {p.community && ` · ${p.community.name}`}
                    {' · '}{new Date(p.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => runOne(p.id, postPath(p.id, 'approve'), 'Post published.')}
                    disabled={busy === p.id}
                    className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                  >
                    {busy === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle className="h-3 w-3" />}
                    Publish
                  </button>
                  <button
                    onClick={() => arm(`${p.id}:remove`, () => runOne(p.id, postPath(p.id, 'remove'), 'Post removed.'))}
                    disabled={busy === p.id}
                    className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                  >
                    <XCircle className="h-3 w-3" />
                    {armed === `${p.id}:remove` ? 'Sure?' : 'Remove'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {posts.length < postTotal && (
          <button onClick={() => setLimit((l) => l + 20)} className="mt-3 text-sm font-medium text-[var(--primary)] hover:underline">
            Show more ({postTotal - posts.length} more)
          </button>
        )}
      </section>
    </div>
  );
}
