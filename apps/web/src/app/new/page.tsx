import type { Metadata } from 'next';
import Link from 'next/link';
import { breadcrumbLd, collectionLd, jsonLdString } from '@/lib/jsonld';
import { serverApiFetch } from '@/lib/api';
import { PostCard } from '@/components/post-card';

export const metadata: Metadata = {
  title: 'New to askvyo? Start here',
  description: 'askvyo is a Malayalam-first Q&A community. Ask in Malayalam, English or Manglish, read real answers, and join in.',
  alternates: { canonical: '/new' },
};
export const revalidate = 300;

type Post = Parameters<typeof PostCard>[0];

const steps = [
  { ml: 'ചോദിക്കൂ', en: 'Ask', text: 'Type your question in Malayalam, English or Manglish. Nobody needs perfect spelling.', href: '/ask', cta: 'Ask a question' },
  { ml: 'ഉത്തരം പറയൂ', en: 'Answer', text: 'Know something? Answer in your own words. Helpful answers rise to the top.', href: '/unanswered', cta: 'See unanswered questions' },
  { ml: 'പിന്തുടരൂ', en: 'Follow', text: 'Follow topics and communities: Kerala, UAE life, jobs, health and Ayurveda, money and more.', href: '/tags', cta: 'Browse topics' },
];

export default async function NewHerePage() {
  const posts = await serverApiFetch<{ data: Post[] }>('/api/v1/trending/posts?limit=3').then((r) => r.data).catch(() => [] as Post[]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(collectionLd({ name: 'New to askvyo', description: String(metadata.description), path: '/new' })) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'New to askvyo', path: '/new' }])) }} />
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-malayalam text-4xl font-bold leading-tight text-[var(--text)]">അറിവ് പങ്കുവെക്കൂ</h1>
      <p className="mt-3 text-lg text-[var(--text-secondary)]">
        askvyo is a Malayalam-first question and answer community for Kerala and Gulf Malayalis. It is free, and you can read every answer without an account.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/register" className="rounded-lg bg-[var(--primary)] px-5 py-2.5 font-medium text-white hover:opacity-90">Join free</Link>
        <Link href="/discover" className="rounded-lg border border-[var(--border)] px-5 py-2.5 font-medium text-[var(--text)] hover:bg-[var(--surface-2)]">Read questions</Link>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {steps.map((s) => (
          <section key={s.en} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-malayalam text-xl font-semibold text-[var(--text)]">{s.ml}</h2>
            <p className="text-xs uppercase tracking-wide text-[var(--text-muted)]">{s.en}</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{s.text}</p>
            <Link href={s.href} className="mt-3 inline-block text-sm font-medium text-[var(--primary)] hover:underline">{s.cta} →</Link>
          </section>
        ))}
      </div>
      {posts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-[var(--text)]">What people are asking</h2>
          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {posts.map((p) => <PostCard key={p.id} {...p} />)}
          </div>
        </section>
      )}
    </div>
    </>
  );
}
