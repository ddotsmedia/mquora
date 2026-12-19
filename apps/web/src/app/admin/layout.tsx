import { redirect } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@/auth';
import AdminNav from '@/components/admin/AdminNav';
import CommandPalette from '@/components/admin/CommandPalette';
import MobileNav from '@/components/admin/MobileNav';
import SavedViews from '@/components/admin/SavedViews';
import { Suspense } from 'react';
import SignOutButton from '@/components/sign-out-button';
import { TwoFactorSettings } from '@/components/two-factor-settings';
import { isStaffRole } from '@/lib/roles';
import { getLiveRole, getTwoFactorStatus } from '@/lib/admin-server';


export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const role = session ? await getLiveRole() : undefined;
  if (!session || !role || !isStaffRole(role)) redirect('/login?callbackUrl=/admin/dashboard');
  if (!session.user?.accessToken || session.error) redirect('/login?expired=1&callbackUrl=/admin/dashboard');

  const tf = await getTwoFactorStatus();
  const gated = !!tf?.required && !tf.enabled;

  return (
    <div className="dark min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border)] bg-[var(--surface)] md:flex">
        <Link href="/admin/dashboard" className="flex items-center gap-3 border-b border-[var(--border)] px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--primary)] to-emerald-600 font-bold text-white shadow-lg shadow-emerald-900/40">
            മ്
          </span>
          <span>
            <span className="block text-base font-semibold leading-tight">askvyo</span>
            <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Admin console</span>
          </span>
        </Link>
        <AdminNav />
        <div className="border-t border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">Signed in as {session.user?.email}</div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg)]/80 px-4 py-3 backdrop-blur md:px-8">
          <div className="hidden text-sm text-[var(--text-secondary)] md:block">Malayalam-first community · Admin</div>
          <div className="flex items-center gap-3">
            <CommandPalette />
            <Suspense fallback={null}><SavedViews /></Suspense>
            <Link href="/admin/account" title="My account" className="rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/20">
              {role === 'SUPER_ADMIN' ? 'Super admin' : role === 'ADMIN' ? 'Admin' : 'Moderator'}
            </Link>
            <Link href="/" className="hidden text-sm text-[var(--text-secondary)] hover:text-[var(--text)] sm:inline">View site →</Link>
            <SignOutButton />
          </div>
        </header>
        {tf && !tf.enabled && !gated && role !== 'COMMUNITY_MODERATOR' && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm md:px-8">
            Your account has no two-factor sign-in. <Link href="/admin/account" className="font-medium text-[var(--accent)] hover:underline">Set it up</Link> to protect the admin console.
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-8 md:py-8">{gated ? (
            <div className="mx-auto max-w-xl space-y-4">
              <h2 className="text-2xl font-semibold">Set up two-factor sign-in</h2>
              <p className="text-sm text-[var(--text-secondary)]">The site requires two-factor sign-in for staff. Turn it on below to continue to the admin console.</p>
              <TwoFactorSettings />
              <a href="/admin/dashboard" className="inline-block text-sm text-[var(--accent)] hover:underline">I have turned it on — continue →</a>
            </div>
          ) : (
            children
          )}
        </main>
        <MobileNav />
      </div>
    </div>
  );
}
