import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { serverApiFetch, ApiError } from '@/lib/api';
import { PostCard } from '@/components/post-card';
import { FollowTopicButton } from '@/components/follow-topic-button';
import { DocumentLanguage } from '@/components/document-language';
import { pageLang } from '@/lib/lang';
import { siteOrigin } from '@/lib/site';
import { keywordsForTopic } from '@/lib/seo-keywords';

export const dynamic = 'force-dynamic';

type Post = Parameters<typeof PostCard>[0] & { id: string };
type TagPage = { id: string; name: string; slug: string; postCount: number; posts: Post[] };

async function load(slug: string): Promise<TagPage | null> {
  try {
    return await serverApiFetch<TagPage>(`/api/v1/tags/${encodeURIComponent(slug)}`, undefined, { cache: 'no-store' });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tag = await load(slug).catch(() => null);
  if (!tag) return { title: 'Topic not found' };
  const description = `${tag.postCount} Malayalam questions about ${tag.name}, answered by Kerala and Gulf Malayalis on askvyo. Ask your own question in Malayalam, English or Manglish.`;
  return {
    title: `#${tag.name} questions in Malayalam — askvyo`,
    description,
    keywords: keywordsForTopic(tag.slug, tag.name),
    alternates: { canonical: `/t/${tag.slug}` },
    openGraph: { title: `#${tag.name} questions in Malayalam — askvyo`, description, type: 'website', url: `/t/${tag.slug}`, siteName: 'askvyo' },
    twitter: { card: 'summary', title: `#${tag.name} questions on askvyo`, description },
  };
}

export default async function TagDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tag = await load(slug);
  if (!tag) notFound();

  const unanswered = tag.posts.filter((p) => p.answerCount === 0).slice(0, 5);
  const byAuthor = new Map<string, { name: string; username: string; count: number }>();
  for (const p of tag.posts) {
    if (!p.author?.username) continue;
    const e = byAuthor.get(p.author.username) ?? { name: p.author.displayName, username: p.author.username, count: 0 };
    e.count += 1;
    byAuthor.set(p.author.username, e);
  }
  const contributors = [...byAuthor.values()].sort((a, b) => b.count - a.count).slice(0, 5);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <DocumentLanguage lang={pageLang(tag.name)} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': `${siteOrigin()}/t/${tag.slug}#page`,
                url: `${siteOrigin()}/t/${tag.slug}`,
                name: `#${tag.name} questions`,
                description: `${tag.postCount} questions about ${tag.name} on askvyo`,
                isPartOf: { '@id': `${siteOrigin()}/#website` },
                about: { '@type': 'Thing', name: tag.name },
                mainEntity: {
                  '@type': 'ItemList',
                  numberOfItems: tag.posts.length,
                  itemListElement: tag.posts.slice(0, 20).map((p, i) => ({
                    '@type': 'ListItem',
                    position: i + 1,
                    url: `${siteOrigin()}/q/${p.seoSlug}`,
                    name: p.title,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: siteOrigin() },
                  { '@type': 'ListItem', position: 2, name: 'Topics', item: `${siteOrigin()}/tags` },
                  { '@type': 'ListItem', position: 3, name: tag.name, item: `${siteOrigin()}/t/${tag.slug}` },
                ],
              },
            ],
          }).replace(/</g, '\\u003c'),
        }}
      />
      <Link href="/tags" className="text-sm text-[var(--primary)] hover:underline">← All topics</Link>
      <header className="mb-6 mt-2 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">#{tag.name}</h1>
          <h2 className="text-sm font-normal text-[var(--text-secondary)]">{tag.postCount} question{tag.postCount === 1 ? '' : 's'} about #{tag.name}</h2>
        </div>
        <div className="flex gap-2">
          <FollowTopicButton slug={tag.slug} />
          <Link href="/ask" className="rounded-full bg-[var(--primary)] px-4 py-1.5 text-sm font-medium text-white hover:opacity-90">Ask a question</Link>
        </div>
      </header>
      {(unanswered.length > 0 || contributors.length > 1) && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          {unanswered.length > 0 && (
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="mb-2 text-sm font-semibold text-[var(--text)]">Needs an answer</h2>
              <ul className="space-y-1.5">
                {unanswered.map((p) => (
                  <li key={p.id}><Link href={`/q/${p.seoSlug}`} className="text-sm text-[var(--primary)] hover:underline">{p.title}</Link></li>
                ))}
              </ul>
            </section>
          )}
          {contributors.length > 1 && (
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="mb-2 text-sm font-semibold text-[var(--text)]">Active in #{tag.name}</h2>
              <ul className="space-y-1.5">
                {contributors.map((c) => (
                  <li key={c.username} className="flex items-center justify-between gap-2 text-sm">
                    <Link href={`/profile/${c.username}`} className="text-[var(--text)] hover:underline">{c.name}</Link>
                    <span className="text-xs text-[var(--text-muted)]">{c.count} question{c.count === 1 ? '' : 's'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        {tag.posts.length ? tag.posts.map((p) => <PostCard key={p.id} {...p} />) : <p className="p-8 text-center text-[var(--text-muted)]">No questions yet.</p>}
      </div>
    </div>
  );
}
