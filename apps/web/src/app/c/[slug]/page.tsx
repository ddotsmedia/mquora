import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { serverApiFetch } from '@/lib/api';
import { PostCard } from '@/components/post-card';
import { JoinButton } from '@/components/join-button';
import { RequestJoinButton } from '@/components/request-join-button';
import { InviteButton } from '@/components/invite-button';
import { siteOrigin } from '@/lib/site';
import { pageLang } from '@/lib/lang';
import { DocumentLanguage } from '@/components/document-language';

interface Community {
  id: string;
  slug: string;
  name: string;
  description?: string;
  isPublic?: boolean;
  memberCount: number;
  postCount: number;
  createdAt: string;
  parent?: { id: string; slug: string; name: string } | null;
  children?: { id: string; slug: string; name: string; postCount: number }[];
}

interface Post {
  id: string;
  seoSlug: string;
  title: string;
  language: string;
  voteScore: number;
  answerCount: number;
  viewCount: number;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
  };
  community: {
    id: string;
    slug: string;
    name: string;
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const community = await serverApiFetch<Community>(`/api/v1/communities/${slug}`);
    return {
      title: `${community.name} questions and answers — askvyo`,
      description: community.description || `${community.name} questions and answers in Malayalam on askvyo. Ask, answer and learn with Kerala and Gulf Malayalis.`,
      alternates: { canonical: `/c/${community.slug}` },
      openGraph: {
        title: community.name,
        description: community.description || `${community.name} questions and answers in Malayalam on askvyo. Ask, answer and learn with Kerala and Gulf Malayalis.`,
        type: 'website',
        url: `/c/${community.slug}`,
        siteName: 'askvyo',
      },
      twitter: { card: 'summary', title: community.name, description: community.description || `Join ${community.name} on askvyo` },
    };
  } catch {
    return { title: 'Community not found' };
  }
}

export default async function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let community: Community | null = null;
  let posts: Post[] = [];

  try {
    community = await serverApiFetch<Community>(`/api/v1/communities/${slug}`);
    const response = await serverApiFetch<{ data: Post[]; nextCursor: string | null }>(
      `/api/v1/posts?communityId=${community.id}&limit=20`,
    );
    posts = response.data;
  } catch (error) {
    console.error('Failed to fetch community:', error);
    notFound();
  }

  if (!community) notFound();

  const origin = siteOrigin();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${origin}/c/${community.slug}#page`,
        url: `${origin}/c/${community.slug}`,
        name: `${community.name} questions and answers`,
        description: community.description || `${community.name} questions and answers in Malayalam on askvyo`,
        isPartOf: { '@id': `${origin}/#website` },
        about: { '@type': 'Thing', name: community.name },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
          { '@type': 'ListItem', position: 2, name: 'Communities', item: `${origin}/communities` },
          { '@type': 'ListItem', position: 3, name: community.name, item: `${origin}/c/${community.slug}` },
        ],
      },
    ],
  };

  return (
    <div className="max-w-3xl mx-auto">
      <DocumentLanguage lang={pageLang(community.name, community.description)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="border-b border-[var(--border)] p-6 bg-[var(--surface)]">
        {community.parent && (
          <p className="mb-1 text-sm">
            <Link href={`/c/${community.parent.slug}`} className="text-[var(--primary)] hover:underline">
              {community.parent.name}
            </Link>
            <span className="text-[var(--text-muted)]"> › Sub-category</span>
          </p>
        )}
        <h1 className="text-3xl font-bold text-[var(--text)]">{community.name}</h1>
        <h2 className="sr-only">Latest Malayalam questions and answers in {community.name}</h2>
        <p className="text-[var(--text-secondary)] mt-2">{community.description || 'No description'}</p>
        {community.children && community.children.length > 0 && (
          <nav aria-label="Sub-categories" className="mt-4 flex flex-wrap gap-2">
            {community.children.map((c) => (
              <Link
                key={c.id}
                href={`/c/${c.slug}`}
                className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-sm text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--primary)] transition-colors"
              >
                {c.name}
                {c.postCount > 0 && <span className="ml-1 text-xs text-[var(--text-muted)]">{c.postCount}</span>}
              </Link>
            ))}
          </nav>
        )}
        <div className="flex gap-4 mt-4 text-sm">
          <span className="text-[var(--text-muted)]">{community.memberCount} members</span>
          <span className="text-[var(--text-muted)]">{community.postCount} posts</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {community.isPublic ? <JoinButton communityId={community.id} /> : <RequestJoinButton communityId={community.id} />}
          <InviteButton communityId={community.id} />
          <Link
            href={`/c/${community.slug}/members`}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--primary)] transition-colors"
          >
            Members
          </Link>
          <Link
            href={`/ask?communityId=${community.id}`}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--primary)] hover:border-[var(--primary)] transition-colors"
          >
            Ask a question
          </Link>
          <Link
            href={`/create/article?communityId=${community.id}`}
            className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-1.5 text-sm text-[var(--text-secondary)] hover:text-amber-600 hover:border-amber-500 transition-colors"
          >
            ✍️ Write article
          </Link>
        </div>
      </div>

      {/* Community Rules — parsed from description lines starting with a number */}
      {community.description && (() => {
        const ruleLines = community.description.split('\n').filter((l) => /^\d+[\.\)]\s/.test(l.trim()));
        if (ruleLines.length < 2) return null;
        return (
          <div className="border-b border-[var(--border)] bg-[var(--surface-2)] px-6 py-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">Community Rules</h2>
            <ol className="space-y-2">
              {ruleLines.map((line, i) => (
                <li key={i} className="flex gap-2 text-sm text-[var(--text-secondary)]">
                  <span className="shrink-0 font-semibold text-[var(--primary)]">{i + 1}.</span>
                  <span>{line.replace(/^\d+[\.\)]\s+/, '')}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      })()}

      <div className="divide-y divide-[var(--border)]">
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} {...post} />)
        ) : (
          <div className="p-8 text-center text-[var(--text-muted)]">
            <p>No posts yet in this community.</p>
          </div>
        )}
      </div>
    </div>
  );
}
