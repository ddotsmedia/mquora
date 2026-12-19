import Link from 'next/link';
import { adminFetch } from '@/lib/admin-server';
import { Badge, DataTable, EmptyState, PageHeader, Panel } from '@/components/admin/ui';
import { HorizontalBars } from '@/components/admin/Charts';

function Ranges({ current }: { current: number }) {
  return (
    <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-sm" role="group" aria-label="Date range">
      {[7, 30, 90].map((n) => (
        <Link key={n} href={`/admin/report-analytics?days=${n}`} className={`rounded-lg px-3 py-1.5 ${n === current ? 'bg-[var(--accent)] font-medium text-[#0b1a10]' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'}`}>{n}d</Link>
      ))}
    </div>
  );
}

type Data = {
  days: number;
  byReason: { reason: string; count: number }[];
  byStatus: { status: string; count: number }[];
  repeatOffenders: { id: string; username: string; reports: number }[];
  responders: { username: string; resolved: number; avgHours: number }[];
};

export default async function ReportAnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days } = await searchParams;
  const range = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
  const d = await adminFetch<Data>('/insights/reports', { query: { days: range } });
  return (
    <div className="space-y-6">
      <PageHeader title="Report analytics" description={`Reports received in the last ${d.days} days.`} actions={<Ranges current={d.days} />} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Reports by reason">
          {d.byReason.length ? <HorizontalBars data={d.byReason.map((r) => ({ name: r.reason.replace(/_/g, ' ').toLowerCase(), value: r.count }))} color="#fb7185" /> : <EmptyState title="No reports in this range" />}
        </Panel>
        <Panel title="Where they stand">
          {d.byStatus.length ? (
            <ul className="space-y-2 text-sm">
              {d.byStatus.map((s) => (
                <li key={s.status} className="flex items-center justify-between"><Badge value={s.status} /><span className="font-medium">{s.count}</span></li>
              ))}
            </ul>
          ) : <EmptyState title="Nothing to show" />}
        </Panel>
        <Panel title="Members reported repeatedly (2 or more)">
          {d.repeatOffenders.length ? (
            <DataTable head={['Member', 'Reports']}>
              {d.repeatOffenders.map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2.5"><Link href={`/admin/users/${u.id}`} className="hover:underline">@{u.username}</Link></td>
                  <td className="px-3 py-2.5">{u.reports}</td>
                </tr>
              ))}
            </DataTable>
          ) : <EmptyState title="No repeat reports" />}
        </Panel>
        <Panel title="Moderator response time">
          {d.responders.length ? (
            <DataTable head={['Moderator', 'Resolved', 'Avg hours to resolve']}>
              {d.responders.map((r) => (
                <tr key={r.username}>
                  <td className="px-3 py-2.5">@{r.username}</td>
                  <td className="px-3 py-2.5">{r.resolved}</td>
                  <td className="px-3 py-2.5">{r.avgHours}</td>
                </tr>
              ))}
            </DataTable>
          ) : <EmptyState title="No resolved reports in this range" />}
        </Panel>
      </div>
    </div>
  );
}
