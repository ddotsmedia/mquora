import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticPage } from '@/components/static-page';
import { DOUBT_PAGES } from '@/lib/doubt-pages';

export const metadata: Metadata = {
  title: 'Malayalam questions and doubts — askvyo',
  description: 'Malayalam doubt pages on askvyo: ask in Malayalam, Manglish or English about UAE visas, Gulf life, jobs, Ayurveda and more.',
  alternates: { canonical: '/doubts' },
};

export default function DoubtsHubPage() {
  return (
    <StaticPage title="സംശയങ്ങൾ / Doubts" subtitle="Pick a topic and ask in Malayalam, Manglish or English.">
      <ul>
        {DOUBT_PAGES.map((p) => (
          <li key={p.slug}>
            <Link href={`/doubts/${p.slug}`} className="font-medium text-[var(--primary)] hover:underline">{p.title}</Link>
            {' — '}
            <span>{p.english}</span>
          </li>
        ))}
      </ul>
      <p><Link href="/ask" className="font-medium text-[var(--primary)] hover:underline">Ask a question →</Link></p>
    </StaticPage>
  );
}
