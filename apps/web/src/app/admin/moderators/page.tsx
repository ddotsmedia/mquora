import { adminFetch } from '@/lib/admin-server';
import { Badge, DataTable, EmptyState, PageHeader, Panel } from '@/components/admin/ui';
import FilterSelect from '@/components/admin/FilterSelect';

type Row = {
  id: string;
  username: string;
  role: string;
  resolved: number;
  avgHours: number | null;
  byAction: Record<string, number>;
  assignedOpen: number;
};

const actionLabels: [string, string][] = [['DISMISS', 'dismissed'], ['WARN', 'warned'], ['REMOVE', 'removed']];

export default async function ModeratorActivityPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const rows = await adminFetch<Row[]>('/moderators', { query: { days } });

  return (
    <div className="space-y-6">
      <PageHeader title="Moderator activity" description="Reports resolved by each staff member and how quickly." />
      <Panel>
        <div className="mb-4">
          <FilterSelect
            name="days"
            label="Period"
            options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]}
          />
        </div>
        {rows.length ? (
          <DataTable head={['Staff', 'Role', 'Resolved', 'Average time to resolve', 'What they did', 'Open and assigned']}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-3 font-medium">@{r.username}</td>
                <td className="px-3 py-3"><Badge value={r.role} /></td>
                <td className="px-3 py-3 tabular-nums">{r.resolved}</td>
                <td className="px-3 py-3 tabular-nums">{r.avgHours === null ? '—' : r.avgHours < 1 ? 'under 1 hour' : `${r.avgHours} hours`}</td>
                <td className="px-3 py-3 text-xs text-[var(--text-secondary)]">
                  {actionLabels.map(([k, l]) => `${r.byAction[k] ?? 0} ${l}`).join(' · ')}
                </td>
                <td className="px-3 py-3 tabular-nums">{r.assignedOpen}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState title="No staff accounts found" />
        )}
      </Panel>
    </div>
  );
}
