import { adminFetch } from '@/lib/admin-server';
import { PageHeader, Panel } from '@/components/admin/ui';
import { PrintButton } from '@/components/admin/PrintButton';

type Data = { generatedAt: string; from: string; to: string; rows: { metric: string; current: number; previous: number }[] };

export default async function WeeklyReportPage() {
  const d = await adminFetch<Data>('/insights/weekly');
  const fmt = (v: string) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly report"
        description={`${fmt(d.from)} to ${fmt(d.to)} compared with the 7 days before.`}
        actions={
          <>
            <a href="/admin/export/summary" className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm print:hidden">Download CSV</a>
            <PrintButton />
          </>
        }
      />
      <Panel title="askvyo.com summary">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-[var(--text-muted)]"><th className="py-2 font-normal">Metric</th><th className="py-2 text-right font-normal">This week</th><th className="py-2 text-right font-normal">Last week</th><th className="py-2 text-right font-normal">Change</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {d.rows.map((r) => {
              const diff = r.current - r.previous;
              const pct = r.previous ? Math.round((diff / r.previous) * 100) : null;
              return (
                <tr key={r.metric}>
                  <td className="py-3">{r.metric}</td>
                  <td className="py-3 text-right font-medium">{r.current.toLocaleString()}</td>
                  <td className="py-3 text-right text-[var(--text-secondary)]">{r.previous.toLocaleString()}</td>
                  <td className={`py-3 text-right ${diff >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{diff >= 0 ? '+' : ''}{diff}{pct !== null ? ` (${pct}%)` : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-4 text-xs text-[var(--text-muted)]">Generated {new Date(d.generatedAt).toLocaleString('en-GB', { timeZone: 'Asia/Dubai' })} (Gulf time).</p>
      </Panel>
    </div>
  );
}
