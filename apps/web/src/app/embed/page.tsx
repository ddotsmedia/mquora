import type { Metadata } from 'next';
import { siteOrigin } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Add askvyo questions to your website',
  description: 'Copy one line of HTML to show the latest askvyo questions on your own website.',
  alternates: { canonical: '/embed' },
};

export default function EmbedHelp() {
  const code = `<iframe src="${siteOrigin()}/embed/latest?n=6" title="askvyo latest questions" width="100%" height="420" style="border:0" loading="lazy"></iframe>`;
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-3 text-2xl font-bold text-[var(--text)]">Show askvyo questions on your website</h1>
      <p className="mb-4 text-[var(--text-secondary)]">Paste this where you want the list. Use n=3 to 12 to change how many questions show.</p>
      <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs"><code>{code}</code></pre>
      <h2 className="mb-2 mt-8 text-lg font-semibold text-[var(--text)]">Preview</h2>
      <iframe src="/embed/latest?n=6" title="askvyo latest questions" width="100%" height="420" className="rounded-lg border border-[var(--border)]" loading="lazy" />
    </main>
  );
}
