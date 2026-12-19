import Link from 'next/link';
import { adminFetch } from '@/lib/admin-server';
import { DataTable, EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import BulkUsersForm from '@/components/admin/BulkUsersForm';

type Row = {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  isApproved: boolean;
  linkItems: number;
  last24h: number;
  score: number;
};

export default async function SpamPage() {
  const rows = await adminFetch<Row[]>('/spam');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Spam watch"
        description="Accounts under 3 days old that posted links or many items in a day. Highest score first. Check before suspending."
      />
      <Panel>
        {rows.length ? (
          <BulkUsersForm actions={['BAN', 'APPROVE']}>
            <DataTable head={['', 'Account', 'Joined', 'Items with links', 'Posts in 24h', 'Approved', 'Score']}>
              {rows.map((u) => (
                <tr key={u.id} className="hover:bg-[var(--surface-2)]/60">
                  <td className="px-3 py-3"><input type="checkbox" name="ids" value={u.id} aria-label={`Select @${u.username}`} /></td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/users/${u.id}`} className="font-medium text-[var(--accent)] hover:underline">@{u.username}</Link>
                    <p className="text-xs text-[var(--text-muted)]">{u.email}</p>
                  </td>
                  <td className="px-3 py-3 text-[var(--text-secondary)]">{formatDate(u.createdAt)}</td>
                  <td className="px-3 py-3 tabular-nums">{u.linkItems}</td>
                  <td className="px-3 py-3 tabular-nums">{u.last24h}</td>
                  <td className="px-3 py-3">{u.isApproved ? 'Yes' : 'No'}</td>
                  <td className="px-3 py-3 tabular-nums font-medium">{u.score}</td>
                </tr>
              ))}
            </DataTable>
          </BulkUsersForm>
        ) : (
          <EmptyState title="Nothing suspicious right now" description="New accounts with links or bursts of posts will appear here." />
        )}
      </Panel>
    </div>
  );
}
