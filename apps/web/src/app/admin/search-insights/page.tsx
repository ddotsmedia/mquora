import { adminFetch } from '@/lib/admin-server';
import { DataTable, EmptyState, PageHeader, Panel, StatCard } from '@/components/admin/ui';
import { HorizontalBars } from '@/components/admin/Charts';
import { Search, SearchX, Target } from 'lucide-react';

type Data = {
  top: { query: string; count: number }[];
  zero: { query: string; count: number }[];
  total: number;
  zeroTotal: number;
  hitRate: number | null;
};

export default async function SearchInsightsPage() {
  const d = await adminFetch<Data>('/insights/search');
  return (
    <div className="space-y-6">
      <PageHeader title="Search insights" description="What members look for. Counting starts when this page was first deployed, and only queries are kept, never who searched." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Searches counted" value={d.total} icon={Search} tone="sky" />
        <StatCard label="Found something" value={d.hitRate === null ? '–' : `${d.hitRate}%`} icon={Target} tone="green" hint="share of searches with results" />
        <StatCard label="Found nothing" value={d.zeroTotal} icon={SearchX} tone="rose" hint="topics to write about" />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Most searched">
          {d.top.length ? <HorizontalBars data={d.top.slice(0, 12).map((r) => ({ name: r.query.slice(0, 22), value: r.count }))} color="#38bdf8" /> : <EmptyState title="No searches counted yet" />}
        </Panel>
        <Panel title="Searches with no results (content gaps)">
          {d.zero.length ? (
            <DataTable head={['Search', 'Times']}>
              {d.zero.map((r) => (
                <tr key={r.query}>
                  <td className="px-3 py-2.5">{r.query}</td>
                  <td className="px-3 py-2.5">{r.count}</td>
                </tr>
              ))}
            </DataTable>
          ) : <EmptyState title="No empty searches" description="Every search found something." />}
        </Panel>
      </div>
    </div>
  );
}
