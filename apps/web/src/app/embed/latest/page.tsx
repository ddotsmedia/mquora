import type { Metadata } from 'next';
import { siteOrigin } from '@/lib/site';
import { fetchRecentQuestions } from '@/lib/recent-questions';

// Iframe-friendly list of the newest questions, for the owner's other sites. No navbar/footer (see PublicOnly); framing allowed in proxy.ts.
export const revalidate = 600;
export const metadata: Metadata = { title: 'Latest questions on askvyo', robots: { index: false, follow: true } };

export default async function EmbedLatest({ searchParams }: { searchParams: Promise<{ n?: string }> }) {
  const { n } = await searchParams;
  const count = Math.min(Math.max(Number(n) || 6, 1), 12);
  const base = siteOrigin();
  const items = (await fetchRecentQuestions(count)).slice(0, count);
  return (
    <div className="mx-auto max-w-xl p-3">
      <p className="mb-2 text-sm font-semibold text-[var(--text)]">askvyo — പുതിയ ചോദ്യങ്ങൾ</p>
      <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        {items.map((q) => (
          <li key={q.seoSlug}>
            <a href={`${base}/q/${q.seoSlug}`} target="_blank" rel="noopener" className="flex items-start justify-between gap-3 px-3 py-2 text-sm text-[var(--text)] hover:bg-[var(--surface-2)]">
              <span>{q.title}</span>
              {typeof q.answerCount === 'number' && <span className="shrink-0 text-xs text-[var(--text-muted)]">{q.answerCount} answers</span>}
            </a>
          </li>
        ))}
        {items.length === 0 && <li className="px-3 py-3 text-sm text-[var(--text-muted)]">No questions yet.</li>}
      </ul>
      <a href={`${base}/ask`} target="_blank" rel="noopener" className="mt-2 inline-block text-sm font-medium text-[var(--primary)]">
        നിങ്ങളുടെ ചോദ്യം ചോദിക്കൂ →
      </a>
    </div>
  );
}
