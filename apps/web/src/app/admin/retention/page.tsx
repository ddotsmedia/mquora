import Link from 'next/link';
import { adminFetch } from '@/lib/admin-server';
import { DataTable, EmptyState, PageHeader, Panel, StatCard } from '@/components/admin/ui';
import { UserX } from 'lucide-react';

type Data = {
  cohorts: { cohort: string; size: number; weeks: (number | null)[] }[];
  inactiveCount: number;
  inactiveTop: { id: string; username: string; displayName: string; reputationScore: number; lastActiveDay: string | null }[];
};

export default async function RetentionPage() {
  const d = await adminFetch<Data>('/insights/retention');
  return (
    <div className="space-y-6">
      <PageHeader title="Retention" description="Of the members who joined in a given week, the share who signed in again in each following week." />
      <Panel title="Weekly sign-up cohorts">
        {d.cohorts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-separate border-spacing-1 text-sm">
              <thead>
                <tr className="text-xs text-[var(--text-muted)]">
                  <th className="text-left font-normal">Joined week</th>
                  <th className="text-right font-normal">Members</th>
                  {Array.from({ length: 8 }, (_, k) => <th key={k} className="font-normal">{k === 0 ? 'Wk 0' : `+${k}`}</th>)}
                </tr>
              </thead>
              <tbody>
                {d.cohorts.map((c) => (
                  <tr key={c.cohort}>
                    <td className="whitespace-nowrap pr-3 text-[var(--text-secondary)]">{c.cohort}</td>
                    <td className="pr-3 text-right">{c.size}</td>
                    {c.weeks.map((v, k) => (
                      <td key={k} className="rounded-md px-2 py-1.5 text-center text-xs" style={{ background: v === null ? 'transparent' : `rgba(34,197,94,${0.08 + (v / 100) * 0.7})`, color: v === null ? 'var(--text-muted)' : 'var(--text)' }}>
                        {v === null ? '' : `${v}%`}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="No sign-ups in the last 8 weeks" />}
      </Panel>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <StatCard label="Inactive for 30+ days" value={d.inactiveCount} icon={UserX} tone="gold" hint="members who joined over a month ago" />
        <Panel title="Valuable members who went quiet" className="xl:col-span-2">
          {d.inactiveTop.length ? (
            <DataTable head={['Member', 'Reputation', 'Last active']}>
              {d.inactiveTop.map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2.5"><Link href={`/admin/users/${u.id}`} className="hover:underline">{u.displayName} <span className="text-[var(--text-muted)]">@{u.username}</span></Link></td>
                  <td className="px-3 py-2.5">{u.reputationScore}</td>
                  <td className="px-3 py-2.5">{u.lastActiveDay ?? 'never recorded'}</td>
                </tr>
              ))}
            </DataTable>
          ) : <EmptyState title="Nobody to win back" />}
        </Panel>
      </div>
    </div>
  );
}
