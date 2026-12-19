import Link from 'next/link';
import { FileQuestion, HelpCircle, Building2 } from 'lucide-react';
import { adminFetch } from '@/lib/admin-server';
import { DataTable, EmptyState, PageHeader, Panel, StatCard, formatDate } from '@/components/admin/ui';

type Q = { id: string; title: string; seoSlug: string; viewCount: number; createdAt: string };
type Report = {
  total: number;
  sitemapLimit: number;
  unansweredCount: number;
  unanswered: Q[];
  thin: Q[];
  emptyCommunities: { id: string; name: string; slug: string; parent: { name: string } | null }[];
};

function QuestionTable({ rows }: { rows: Q[] }) {
  return (
    <DataTable head={['Question', 'Views', 'Asked']}>
      {rows.map((q) => (
        <tr key={q.id}>
          <td className="max-w-md px-3 py-3">
            <Link href={`/q/${q.seoSlug}`} target="_blank" className="line-clamp-2 text-[var(--accent)] hover:underline">{q.title}</Link>
          </td>
          <td className="px-3 py-3 tabular-nums">{Number(q.viewCount).toLocaleString()}</td>
          <td className="px-3 py-3 text-[var(--text-secondary)]">{formatDate(q.createdAt)}</td>
        </tr>
      ))}
    </DataTable>
  );
}

export default async function SeoPage() {
  const r = await adminFetch<Report>('/seo');
  const overLimit = r.total > r.sitemapLimit;

  return (
    <div className="space-y-6">
      <PageHeader title="SEO" description="Pages that search engines are likely to rank low, and what to do about them." />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard label="Published questions" value={r.total.toLocaleString()} icon={FileQuestion} />
        <StatCard label="Questions with no answer" value={r.unansweredCount.toLocaleString()} icon={HelpCircle} tone="gold" />
        <StatCard label="Empty public communities" value={String(r.emptyCommunities.length)} icon={Building2} tone="sky" />
      </div>

      {overLimit && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          The sitemap lists at most {r.sitemapLimit.toLocaleString()} questions and you have {r.total.toLocaleString()}. The newest ones are the ones at risk of being left out.
        </p>
      )}

      <Panel title="Most-viewed questions with no answer">
        {r.unanswered.length ? <QuestionTable rows={r.unanswered} /> : <EmptyState title="Every question has an answer" />}
        <p className="mt-3 text-xs text-[var(--text-muted)]">Answering these first helps most: they already get visits but give the visitor nothing.</p>
      </Panel>

      <Panel title="Very short questions">
        {r.thin.length ? <QuestionTable rows={r.thin} /> : <EmptyState title="No very short questions" />}
        <p className="mt-3 text-xs text-[var(--text-muted)]">Under 60 characters of detail. Edit or merge them so the page has enough text to rank.</p>
      </Panel>

      <Panel title="Public communities with no questions">
        {r.emptyCommunities.length ? (
          <ul className="grid gap-2 text-sm md:grid-cols-2">
            {r.emptyCommunities.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.slug}`} target="_blank" className="text-[var(--accent)] hover:underline">{c.name}</Link>
                {c.parent && <span className="text-xs text-[var(--text-muted)]"> · in {c.parent.name}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Every public community has questions" />
        )}
        <p className="mt-3 text-xs text-[var(--text-muted)]">Empty pages are thin content. Seed them with a few questions or merge them into a broader community.</p>
      </Panel>
    </div>
  );
}
