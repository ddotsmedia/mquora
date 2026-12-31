import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbLd, collectionLd, jsonLdString } from '@/lib/jsonld';
import { serverApiFetch } from '@/lib/api';
import { PostCard } from '@/components/post-card';

export const metadata: Metadata = {
  title: 'Trending Malayalam questions this week — askvyo',
  description: 'The most upvoted and answered Malayalam questions on askvyo in the last 7 days.',
  alternates: { canonical: '/trending' },
};
export const revalidate = 60;

type Post = Parameters<typeof PostCard>[0];
type Tag = { id: string; name: string; slug: string; postCount: number };

export default async function TrendingPage() {
  const [posts, tags] = await Promise.all([
    serverApiFetch<{ data: Post[] }>('/api/v1/trending/posts?limit=30').then((r) => r.data).catch(() => [] as Post[]),
    serverApiFetch<{ data: Tag[] }>('/api/v1/trending/tags?limit=12').then((r) => r.data).catch(() => [] as Tag[]),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(collectionLd({ name: 'Trending Malayalam questions', description: String(metadata.description), path: '/trending' })) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Trending Malayalam questions', path: '/trending' }])) }} />
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-malayalam text-3xl font-bold text-[var(--text)]">ഈ ആഴ്ചയിലെ ട്രെൻഡിംഗ്</h1>
      <p className="mt-2 text-[var(--text-secondary)]">Trending this week: most upvoted and answered in the last 7 days.</p>
      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((t) => (
            <Link key={t.id} href={`/t/${t.slug}`} className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-sm text-[var(--text-secondary)] hover:text-[var(--text)]">#{t.name}</Link>
          ))}
        </div>
      )}
      <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        {posts.length ? (
          <div className="divide-y divide-[var(--border)]">{posts.map((p) => <PostCard key={p.id} {...p} />)}</div>
        ) : (
          <p className="p-6 text-sm text-[var(--text-muted)]">Nothing is trending yet. <Link href="/ask" className="text-[var(--primary)] hover:underline">Ask the first question</Link>.</p>
        )}
      </div>
      <p className="mt-6 text-sm text-[var(--text-muted)]">
        More: <Link href="/unanswered" className="text-[var(--primary)] hover:underline">unanswered questions</Link> · <Link href="/communities" className="text-[var(--primary)] hover:underline">communities</Link>
      </p>
    </div>
    </>
  );
}
