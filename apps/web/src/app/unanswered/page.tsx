import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbLd, collectionLd, jsonLdString } from '@/lib/jsonld';
import { serverApiFetch } from '@/lib/api';
import { PostCard } from '@/components/post-card';

export const metadata: Metadata = {
  title: 'Unanswered Malayalam questions — askvyo',
  description: 'Questions waiting for an answer. Know the answer? Help a fellow Malayali in Malayalam, English or Manglish.',
  alternates: { canonical: '/unanswered' },
};
export const revalidate = 60;

type Post = Parameters<typeof PostCard>[0];

export default async function UnansweredPage() {
  let posts: Post[] = [];
  try {
    posts = (await serverApiFetch<{ data: Post[] }>('/api/v1/trending/unanswered?limit=30')).data;
  } catch (e) {
    console.error('unanswered load failed', e);
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(collectionLd({ name: 'Unanswered Malayalam questions', description: String(metadata.description), path: '/unanswered' })) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Unanswered Malayalam questions', path: '/unanswered' }])) }} />
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-malayalam text-3xl font-bold text-[var(--text)]">ഉത്തരം കാത്തിരിക്കുന്ന ചോദ്യങ്ങൾ</h1>
      <p className="mt-2 text-[var(--text-secondary)]">Unanswered questions. Know the answer? A short, honest reply helps someone today.</p>
      <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        {posts.length ? (
          <div className="divide-y divide-[var(--border)]">{posts.map((p) => <PostCard key={p.id} {...p} />)}</div>
        ) : (
          <p className="p-6 text-sm text-[var(--text-muted)]">Every question has an answer right now. <Link href="/discover" className="text-[var(--primary)] hover:underline">Browse trending questions</Link>.</p>
        )}
      </div>
      <p className="mt-6 text-sm text-[var(--text-muted)]">
        More: <Link href="/trending" className="text-[var(--primary)] hover:underline">trending this week</Link> · <Link href="/tags" className="text-[var(--primary)] hover:underline">browse topics</Link> · <Link href="/ask" className="text-[var(--primary)] hover:underline">ask a question</Link>
      </p>
    </div>
    </>
  );
}
