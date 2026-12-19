import Link from 'next/link';
import { auth } from '@/auth';
import { adminFetch, getLiveRole } from '@/lib/admin-server';
import { Badge, DataTable, EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import Pagination from '@/components/admin/Pagination';
import { isSuperAdminRole } from '@/lib/roles';

type Member = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  status: string;
  lastLoginAt: string | null;
  actions30d: number;
};

type RoleChange = {
  id: string;
  createdAt: string;
  metadata: { from?: string; to?: string } | null;
  actor: { username: string } | null;
  target: string | null;
  targetId: string | null;
};

const LIMIT = 15;
const label = (r?: string) => (r ? r.replace(/_/g, ' ').toLowerCase() : '—');

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [session, role] = await Promise.all([auth(), getLiveRole()]);
  const superAdmin = isSuperAdminRole(role);

  const team = await adminFetch<Member[]>('/team');
  const history = superAdmin
    ? await adminFetch<{ data: RoleChange[]; total: number }>('/role-history', { query: { page, limit: LIMIT } })
    : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Staff team" description="Everyone with admin or moderator access, and what they have done lately." />

      <Panel title={`Staff (${team.length})`}>
        {team.length ? (
          <DataTable head={['Member', 'Role', 'Status', 'Last sign-in', 'Actions (30 days)', '']}>
            {team.map((m) => (
              <tr key={m.id} className="hover:bg-[var(--surface-2)]/60">
                <td className="px-3 py-3">
                  <p className="font-medium">
                    {m.displayName}
                    {m.id === session?.user?.id && <span className="ml-2 text-xs text-[var(--text-muted)]">(you)</span>}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">@{m.username} · {m.email}</p>
                </td>
                <td className="px-3 py-3"><Badge value={m.role} /></td>
                <td className="px-3 py-3"><Badge value={m.status} /></td>
                <td className="px-3 py-3 text-[var(--text-secondary)]">{m.lastLoginAt ? formatDate(m.lastLoginAt) : 'Never'}</td>
                <td className="px-3 py-3 tabular-nums">{m.actions30d}</td>
                <td className="px-3 py-3 text-right">
                  <Link href={`/admin/users/${m.id}`} className="text-[var(--accent)] hover:underline">
                    {superAdmin && m.id !== session?.user?.id ? 'Change role →' : 'Open →'}
                  </Link>
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState title="No staff accounts" />
        )}
      </Panel>

      {history ? (
        <Panel title="Role changes">
          {history.data.length ? (
            <DataTable head={['When', 'By', 'User', 'Change']}>
              {history.data.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-3 py-3 text-[var(--text-secondary)]">{formatDate(r.createdAt)}</td>
                  <td className="px-3 py-3">@{r.actor?.username ?? 'system'}</td>
                  <td className="px-3 py-3">
                    {r.targetId ? (
                      <Link href={`/admin/users/${r.targetId}`} className="text-[var(--accent)] hover:underline">
                        @{r.target ?? r.targetId.slice(0, 8)}
                      </Link>
                    ) : '—'}
                  </td>
                  <td className="px-3 py-3 text-sm">{label(r.metadata?.from)} → {label(r.metadata?.to)}</td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState title="No role changes yet" description="Promotions and demotions appear here." />
          )}
          <Pagination basePath="/admin/team" params={{}} page={page} limit={LIMIT} total={history.total} />
        </Panel>
      ) : (
        <p className="text-xs text-[var(--text-muted)]">Only super admins can see the role change history.</p>
      )}
    </div>
  );
}
