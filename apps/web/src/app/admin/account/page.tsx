import Link from 'next/link';
import { auth } from '@/auth';
import { adminFetch, getLiveRole, getTwoFactorStatus } from '@/lib/admin-server';
import { Badge, DataTable, EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import { TwoFactorSettings } from '@/components/two-factor-settings';
import { PasswordChangeForm } from '@/components/password-change-form';
import { NotificationToggle } from '@/components/NotificationToggle';

type Activity = { id: string; action: string; at: string; metadata: Record<string, unknown> | null }[];

const EVENT: Record<string, { text: string; tone: string }> = {
  LOGIN_FAILED: { text: 'Failed sign-in attempt', tone: 'text-red-400' },
  STAFF_LOGIN: { text: 'Signed in', tone: 'text-[var(--text-secondary)]' },
  TWO_FACTOR_ENABLED: { text: 'Two-factor turned on', tone: 'text-emerald-400' },
  TWO_FACTOR_DISABLED: { text: 'Two-factor turned off', tone: 'text-amber-400' },
  TWO_FACTOR_RESET: { text: 'Two-factor reset by a super admin', tone: 'text-amber-400' },
  BACKUP_CODES_REGENERATED: { text: 'New backup codes made', tone: 'text-[var(--text-secondary)]' },
  SIGNED_OUT_EVERYWHERE: { text: 'Signed out everywhere', tone: 'text-[var(--text-secondary)]' },
  SESSIONS_REVOKED: { text: 'Signed out by a super admin', tone: 'text-amber-400' },
};

export default async function AccountPage() {
  const [session, role, tf, activity] = await Promise.all([
    auth(),
    getLiveRole(),
    getTwoFactorStatus(),
    adminFetch<Activity>('/account/activity'),
  ]);
  const user = session?.user;

  return (
    <div className="space-y-6">
      <PageHeader title="My account" description="Your sign-in details and security settings." />

      <Panel title="Phone alerts">
        <p className="mb-3 text-sm text-[var(--text-secondary)]">
          Turn this on in the browser you use on your phone. You get an alert when a new user registers, a question needs review or content is reported, even when the admin page is closed. Do it on each device you want alerts on.
        </p>
        <NotificationToggle />
      </Panel>

      <Panel title="You">
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Name</dt>
            <dd className="mt-1 font-medium">{user?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Email</dt>
            <dd className="mt-1 break-all font-medium">{user?.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Role</dt>
            <dd className="mt-1">{role ? <Badge value={role} /> : '—'}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm">
          Two-factor sign-in:{' '}
          {tf ? (
            tf.enabled ? <span className="text-emerald-400">On</span> : <span className="text-amber-400">Off{tf.required ? ' (required)' : ''}</span>
          ) : (
            <span className="text-[var(--text-muted)]">unknown</span>
          )}
        </p>
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Profile details (name, bio) are on your <Link href="/settings" className="text-[var(--accent)] hover:underline">public profile settings</Link>.
        </p>
      </Panel>

      <TwoFactorSettings />

      <Panel title="Change password">
        <PasswordChangeForm />
      </Panel>

      <Panel title="Your recent security activity">
        {activity.length ? (
          <DataTable head={['When', 'What']}>
            {activity.map((e) => {
              const ev = EVENT[e.action] ?? { text: e.action, tone: '' };
              return (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-3 py-3 text-[var(--text-secondary)]">{formatDate(e.at)}</td>
                  <td className={`px-3 py-3 ${ev.tone}`}>
                    {ev.text}
                    {e.action === 'LOGIN_FAILED' && typeof e.metadata?.reason === 'string' ? (
                      <span className="text-[var(--text-muted)]"> · {e.metadata.reason === 'two_factor' ? 'wrong code' : 'wrong password'}</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <EmptyState title="Nothing yet" description="Your sign-ins and security changes will show up here. If you see a failed attempt you do not recognise, change your password." />
        )}
      </Panel>
    </div>
  );
}
