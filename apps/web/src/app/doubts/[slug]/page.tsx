import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StaticPage } from '@/components/static-page';
import { DocumentLanguage } from '@/components/document-language';
import { DOUBT_PAGES, getDoubtPage } from '@/lib/doubt-pages';
import { siteOrigin } from '@/lib/site';
import { breadcrumbLd, collectionLd, jsonLdString } from '@/lib/jsonld';
import { keywordsForTopic } from '@/lib/seo-keywords';

export function generateStaticParams() {
  return DOUBT_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = getDoubtPage(slug);
  if (!page) return { title: 'Page not found' };
  return {
    title: `${page.english} — askvyo`,
    description: page.description,
    keywords: keywordsForTopic(page.slug, page.english),
    alternates: { canonical: `/doubts/${page.slug}` },
    openGraph: { title: page.english, description: page.description, type: 'website', url: `/doubts/${page.slug}`, siteName: 'askvyo', locale: 'ml_IN' },
    twitter: { card: 'summary', title: page.english, description: page.description },
  };
}

export default async function DoubtPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = getDoubtPage(slug);
  if (!page) notFound();
  const origin = siteOrigin();
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  return (
    <>
      <DocumentLanguage lang="ml" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(faqLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Doubts', path: '/doubts' }, { name: page.english, path: `/doubts/${page.slug}` }])) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(collectionLd({ name: page.english, description: page.description, path: `/doubts/${page.slug}`, items: page.examples.map((e) => ({ name: e, path: '/ask' })) })) }} />
      <StaticPage title={page.title} subtitle={page.english}>
        {page.intro.map((p) => <p key={p}>{p}</p>)}
        <p>
          <Link href="/ask" className="font-medium text-[var(--primary)] hover:underline">ഇപ്പോൾ ചോദ്യം ചോദിക്കുക / Ask a question now →</Link>
        </p>
        <h2>ഉദാഹരണ ചോദ്യങ്ങൾ / Example questions</h2>
        <ul>
          {page.examples.map((e) => <li key={e}>{e}</li>)}
        </ul>
        <h2>പതിവ് ചോദ്യങ്ങൾ / FAQs</h2>
        {page.faqs.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
        <h2>കൂടുതൽ വായിക്കാൻ / More</h2>
        <ul>
          <li><Link href="/doubts" className="text-[var(--primary)] hover:underline">All Malayalam doubt pages</Link></li>
          <li><Link href="/communities" className="text-[var(--primary)] hover:underline">Communities</Link></li>
          <li><Link href="/tags" className="text-[var(--primary)] hover:underline">Topics</Link></li>
          <li><a href={`${origin}/llms.txt`} className="text-[var(--primary)] hover:underline">llms.txt</a></li>
        </ul>
      </StaticPage>
    </>
  );
}
