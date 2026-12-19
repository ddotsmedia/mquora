import Link from 'next/link';
import { auth } from '@/auth';
import { adminFetch, getLiveRole } from '@/lib/admin-server';
import { Badge, DataTable, EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import ActionButton from '@/components/admin/ActionButton';
import { resetTwoFactorAction, revokeSessionsAction } from '@/app/admin/actions';
import { isSuperAdminRole } from '@/lib/roles';

type Overview = {
  required: boolean;
  summary: { staff: number; withTwoFactor: number; admins: number; adminsWithTwoFactor: number };
  members: { id: string; username: string; email: string; role: string; twoFactor: boolean; backupRemaining: number; activeSessions: number; failedLogins7d: number }[];
  events: { id: string; action: string; at: string; actor: string | null; target: string | null; metadata: Record<string, unknown> | null }[];
};

const EVENT: Record<string, { text: string; tone: string }> = {
  LOGIN_FAILED: { text: 'Failed sign-in', tone: 'text-red-400' },
  STAFF_LOGIN: { text: 'Signed in', tone: 'text-[var(--text-secondary)]' },
  TWO_FACTOR_ENABLED: { text: 'Turned on two-factor', tone: 'text-emerald-400' },
  TWO_FACTOR_DISABLED: { text: 'Turned off two-factor', tone: 'text-amber-400' },
  TWO_FACTOR_RESET: { text: 'Two-factor reset by a super admin', tone: 'text-amber-400' },
  BACKUP_CODES_REGENERATED: { text: 'Made new backup codes', tone: 'text-[var(--text-secondary)]' },
  SIGNED_OUT_EVERYWHERE: { text: 'Signed out everywhere', tone: 'text-[var(--text-secondary)]' },
  SESSIONS_REVOKED: { text: 'Signed out by a super admin', tone: 'text-amber-400' },
};

export default async function SecurityPage() {
  const [session, role] = await Promise.all([auth(), getLiveRole()]);
  const superAdmin = isSuperAdminRole(role);
  const data = await adminFetch<Overview>('/security');
  const { summary } = data;
  const missing = data.members.filter((m) => !m.twoFactor);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security"
        description="Two-factor sign-in for staff, sign-in activity and sessions."
        actions={<Link href="/admin/account" className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--surface-2)]">My two-factor settings</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Panel>
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Staff with two-factor</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{summary.withTwoFactor} <span className="text-base text-[var(--text-muted)]">of {summary.staff}</span></p>
        </Panel>
        <Panel>
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Admins with two-factor</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{summary.adminsWithTwoFactor} <span className="text-base text-[var(--text-muted)]">of {summary.admins}</span></p>
        </Panel>
        <Panel>
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Required for staff</p>
          <p className="mt-1 text-2xl font-semibold">{data.required ? 'On' : 'Off'}</p>
          <Link href="/admin/settings" className="mt-1 inline-block text-xs text-[var(--accent)] hover:underline">{superAdmin ? 'Change in site settings →' : 'Set in site settings →'}</Link>
        </Panel>
      </div>

      {missing.length > 0 && !data.required && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          {missing.length} staff account{missing.length === 1 ? ' has' : 's have'} no two-factor sign-in yet. Once everyone has set it up, turn on “Require two-factor sign-in for staff” in site settings.
        </div>
      )}

      <Panel title="Staff">
        {data.members.length ? (
          <DataTable head={['Member', 'Role', 'Two-factor', 'Sessions', 'Failed sign-ins (7 days)', '']}>
            {data.members.map((m) => (
              <tr key={m.id} className="hover:bg-[var(--surface-2)]/60">
                <td className="px-3 py-3">
                  <p className="font-medium">
                    @{m.username}
                    {m.id === session?.user?.id && <span className="ml-2 text-xs text-[var(--text-muted)]">(you)</span>}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">{m.email}</p>
                </td>
                <td className="px-3 py-3"><Badge value={m.role} /></td>
                <td className="px-3 py-3">
                  {m.twoFactor ? (
                    <span className="text-emerald-400">On <span className="text-xs text-[var(--text-muted)]">· {m.backupRemaining} backup</span></span>
                  ) : (
                    <span className="text-amber-400">Off</span>
                  )}
                </td>
                <td className="px-3 py-3 tabular-nums">{m.activeSessions}</td>
                <td className={`px-3 py-3 tabular-nums ${m.failedLogins7d >= 5 ? 'text-red-400' : ''}`}>{m.failedLogins7d}</td>
                <td className="px-3 py-3 text-right">
                  {superAdmin && m.id !== session?.user?.id ? (
                    <span className="inline-flex flex-wrap justify-end gap-2">
                      <ActionButton label="Sign out" confirm={`Sign @${m.username} out of every device?`} run={revokeSessionsAction.bind(null, m.id)} disabled={m.activeSessions === 0} />
                      {m.twoFactor && (
                        <ActionButton label="Reset 2FA" variant="danger" confirm={`Remove two-factor for @${m.username}? They will be signed out.`} run={resetTwoFactorAction.bind(null, m.id)} />
                      )}
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState title="No staff accounts" />
        )}
      </Panel>

      <Panel title="Recent security activity">
        {data.events.length ? (
          <DataTable head={['When', 'Who', 'What']}>
            {data.events.map((e) => {
              const ev = EVENT[e.action] ?? { text: e.action, tone: '' };
              const who = e.action === 'TWO_FACTOR_RESET' || e.action === 'SESSIONS_REVOKED' ? e.target : e.actor;
              return (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-3 py-3 text-[var(--text-secondary)]">{formatDate(e.at)}</td>
                  <td className="px-3 py-3">@{who ?? 'unknown'}</td>
                  <td className={`px-3 py-3 ${ev.tone}`}>
                    {ev.text}
                    {e.action === 'LOGIN_FAILED' && typeof e.metadata?.reason === 'string' ? <span className="text-[var(--text-muted)]"> · {e.metadata.reason === 'two_factor' ? 'wrong code' : 'wrong password'}</span> : null}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <EmptyState title="Nothing yet" description="Sign-ins and security changes will show up here." />
        )}
      </Panel>

      <Panel title="How this is protected">
        <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
          <li>After 8 failed sign-ins in 15 minutes, that staff account cannot sign in for 15 minutes.</li>
          <li>Authenticator codes work once, and each backup code works once.</li>
          <li>Only super admins can reset someone’s two-factor or sign them out, and both are logged.</li>
          <li>Google sign-in is not covered by two-factor here. Turn it on in your Google account.</li>
        </ul>
      </Panel>
    </div>
  );
}
