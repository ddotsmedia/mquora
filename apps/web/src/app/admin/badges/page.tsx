import { adminFetch } from '@/lib/admin-server';
import { DataTable, EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import { BadgeRowActions, NewBadgeForm } from '@/components/admin/BadgeManager';

type Badge = { id: string; name: string; description: string | null; type: string; holders: number; createdAt: string };

export default async function BadgesPage() {
  const badges = await adminFetch<Badge[]>('/badges');
  return (
    <div className="space-y-6">
      <PageHeader title="Badges" description="Create badges and give them to members by hand. Members get a notification when they receive one." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="New badge" className="xl:col-span-1">
          <NewBadgeForm />
        </Panel>
        <Panel title={`All badges (${badges.length})`} className="xl:col-span-2">
          {badges.length ? (
            <DataTable head={['Badge', 'Members', 'Created', 'Award or remove']}>
              {badges.map((b) => (
                <tr key={b.id}>
                  <td className="px-3 py-3">
                    <p className="font-medium">{b.name}</p>
                    {b.description && <p className="text-xs text-[var(--text-muted)]">{b.description}</p>}
                  </td>
                  <td className="px-3 py-3 tabular-nums">{b.holders}</td>
                  <td className="px-3 py-3 text-[var(--text-secondary)]">{formatDate(b.createdAt)}</td>
                  <td className="px-3 py-3"><BadgeRowActions badgeId={b.id} /></td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <EmptyState title="No badges yet" description="Create the first one on the left." />
          )}
        </Panel>
      </div>
    </div>
  );
}
