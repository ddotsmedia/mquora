export const revalidate = 60;

import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiError, serverApiFetch } from '@/lib/api';
import { LanguageBadge } from '@/components/language-badge';
import { DocumentLanguage } from '@/components/document-language';
import { VoteButtons } from '@/components/vote-buttons';
import { DuplicateReportButton } from '@/components/duplicate-report-button';
import { AnswerActions } from '@/components/answer-actions';
import { AnswerEditSuggestions } from '@/components/answer-edit-suggestions';
import { VisitTracker } from '@/components/visit-tracker';
import { BookmarkButton } from '@/components/bookmark-button';
import { SubscribeButton } from '@/components/subscribe-button';
import { AnswerForm } from '@/components/answer-form';
import { Comments } from '@/components/comments';
import { ReportButton } from '@/components/report-button';
import { AnswerSummary } from '@/components/AnswerSummary';
import { AnswerVoting } from '@/components/AnswerVoting';
import Link from 'next/link';
import { ShareButtons } from '@/components/share-buttons';
import { PrintButton } from '@/components/print-button';
import { AcceptButton } from '@/components/accept-button';
import { VerifiedBadge } from '@/components/verified-badge';
import { FollowQuestionButton } from '@/components/follow-question-button';
import { ReadMore } from '@/components/read-more';
import { CollapsedAnswer } from '@/components/collapsed-answer';
import { AnswerQuoteCard } from '@/components/answer-quote-card';
import { ReputationBadge } from '@/components/reputation-badge';
import { AskToAnswer } from '@/components/ask-to-answer';
import { AskFriendWhatsApp } from '@/components/ask-friend-whatsapp';
import { formatDistanceToNow } from 'date-fns';
import { siteOrigin } from '@/lib/site';
import { LockQuestionButton } from '@/components/lock-question-button';

interface Post {
  id: string;
  status?: string;
  isLocked?: boolean;
  lockReason?: string | null;
  mergedInto?: { seoSlug: string; title: string } | null;
  isAnonymous?: boolean;
  seoSlug: string;
  title: string;
  body: string;
  type?: string;
  language: string;
  voteScore: number;
  voteCount?: number;
  answerCount: number;
  commentCount: number;
  viewCount: number;
  followerCount?: number;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string | null;
  author: {
    id: string;
    username: string;
    displayName: string;
    isVerified?: boolean;
  };
  community: {
    id: string;
    slug: string;
    name: string;
  } | null;
  tags?: Array<{ tag: { id: string; name: string; slug: string } }>;
}

interface Answer {
  id: string;
  body: string;
  voteScore: number;
  helpfulCount?: number;
  qualityScore?: number | null;
  viewCount?: number;
  language?: string;
  voteCount?: number;
  isAccepted: boolean;
  commentCount?: number;
  createdAt: string;
  updatedAt?: string;
  editedAt?: string | null;
  isPinned?: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    isVerified?: boolean;
    reputationScore?: number;
    profile?: { credential: string | null } | null;
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ seoSlug: string }>;
}): Promise<Metadata> {
  const { seoSlug } = await params;
  try {
    const post = await serverApiFetch<Post>(`/api/v1/posts/${seoSlug}?view=0`);
    // Search snippets use the accepted answer, or else the top-ranked one, instead of the question body.
    const top = await serverApiFetch<{ data: Array<{ body: string; isAccepted: boolean }> }>(
      `/api/v1/posts/${post.id}/answers?limit=5&sort=suggested`, undefined, { cache: 'no-store' },
    ).then((r) => r.data).catch(() => []);
    const best = top.find((a) => a.isAccepted) ?? top[0];
    const source = best ? best.body : post.body;
    const excerpt = source.replace(/[*#>`_\[\]]/g, '').replace(/\s+/g, ' ').trim().substring(0, 140);
    const desc = `${excerpt} — ${post.answerCount} answer${post.answerCount !== 1 ? 's' : ''} on askvyo`;
    return {
      title: `${post.title.length > 50 ? post.title.slice(0, 50).trimEnd() + '…' : post.title} — askvyo`,
      description: desc,
      alternates: { canonical: `/q/${post.seoSlug}` },
      ...(post.status && post.status !== 'PUBLISHED' ? { robots: { index: false, follow: false } } : {}),
      openGraph: {
        title: post.title,
        description: desc,
        type: 'article',
        publishedTime: post.createdAt,
        ...(post.updatedAt ? { modifiedTime: post.updatedAt } : {}),
        ...(post.isAnonymous ? {} : { authors: [`${siteOrigin()}/profile/${post.author.username}`] }),
        ...(post.community ? { section: post.community.name } : {}),
        ...(post.tags?.length ? { tags: post.tags.map((t) => t.tag.name) } : {}),
        locale: post.language === 'MALAYALAM' || post.language === 'MIXED' ? 'ml_IN' : 'en_IN',
        url: `${siteOrigin()}/q/${post.seoSlug}`,
        siteName: 'askvyo',
      },
      twitter: { card: 'summary_large_image', title: post.title, description: desc },
    };
  } catch {
    return { title: 'Post not found' };
  }
}

export default async function PostPage({ params, searchParams }: { params: Promise<{ seoSlug: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { seoSlug } = await params;
  const sort = (await searchParams).sort === 'recent' ? 'recent' : 'suggested';
  let post: Post | null = null;
  let answers: Answer[] = [];
  let related: Array<{ id: string; seoSlug: string; title: string; answerCount: number }> = [];

  try {
    post = await serverApiFetch<Post>(`/api/v1/posts/${seoSlug}`);
    if (post.mergedInto) {
      const target = post.mergedInto;
      return (
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="text-sm text-[var(--text-muted)]">This question was merged into another question.</p>
          <p className="mt-3 text-[var(--text)]">
            Originally answered:{' '}
            <Link href={`/q/${target.seoSlug}`} className="font-medium text-[var(--primary)] underline">{target.title}</Link>
          </p>
        </div>
      );
    }
    const response = await serverApiFetch<{ data: Answer[]; nextCursor: string | null }>(
      `/api/v1/posts/${post.id}/answers?limit=50&sort=${sort}`, undefined, { cache: 'no-store' },
    );
    answers = response.data;
    related = await serverApiFetch<typeof related>(`/api/v1/posts/${post.id}/related?limit=5`).catch(() => []);
  } catch (error) {
    // Only a genuinely missing or deleted question is a 404; temporary API failures surface as a retryable error.
    if (error instanceof ApiError && (error.status === 404 || error.status === 410)) notFound();
    console.error('Failed to fetch post:', error);
    throw error;
  }

  if (!post || post.deletedAt) notFound();

  // Structured data so Google can show this as a Q&A rich result.
  const origin = siteOrigin();
  const accepted = answers.find((a) => a.isAccepted);
  const toAnswer = (a: Answer) => ({
    '@type': 'Answer',
    text: a.body.slice(0, 2000),
    upvoteCount: a.voteScore,
    dateCreated: a.createdAt,
    url: `${origin}/q/${post!.seoSlug}#answer-${a.id}`,
    ...(a.updatedAt || a.editedAt ? { dateModified: a.updatedAt ?? a.editedAt } : {}),
    inLanguage: a.language === 'MALAYALAM' || a.language === 'MIXED' ? 'ml' : 'en',
    author: { '@type': 'Person', name: a.author.displayName, url: `${origin}/profile/${a.author.username}` },
  });
  const pageLang = post.language === 'MALAYALAM' || post.language === 'MIXED' ? 'ml' : 'en';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    inLanguage: pageLang,
    // Parts a voice assistant or answer engine can read aloud: the question and the best answer.
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', `#answer-${(accepted ?? answers[0])?.id}`] },
    mainEntity: {
      '@type': 'Question',
      name: post.title,
      url: `${origin}/q/${post.seoSlug}`,
      inLanguage: pageLang,
      ...(post.tags?.length ? { keywords: post.tags.map((t) => t.tag.name).join(', ') } : {}),
      text: post.body.slice(0, 2000),
      answerCount: answers.length,
      upvoteCount: post.voteScore,
      dateCreated: post.createdAt,
      ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
      author: post.isAnonymous
        ? { '@type': 'Person', name: post.author.displayName }
        : { '@type': 'Person', name: post.author.displayName, url: `${origin}/profile/${post.author.username}` },
      ...(accepted ? { acceptedAnswer: toAnswer(accepted) } : {}),
      suggestedAnswer: answers.filter((a) => !a.isAccepted).slice(0, 10).map(toAnswer),
    },
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
      ...(post.community
        ? [{ '@type': 'ListItem', position: 2, name: post.community.name, item: `${origin}/c/${post.community.slug}` }]
        : []),
      { '@type': 'ListItem', position: post.community ? 3 : 2, name: post.title, item: `${origin}/q/${post.seoSlug}` },
    ],
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-0">
      {/* QAPage rich results need at least one answer; unanswered questions get only the breadcrumbs. */}
      {answers.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />
      <VisitTracker postId={post.id} />
      {post.status && post.status !== 'PUBLISHED' && (
        <div role="status" className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-foreground">
          <p className="font-semibold">Waiting for review</p>
          <p className="text-[var(--text-muted)]">
            Only you can see this question for now. It goes live once an admin approves it, and we will tell you when that happens. Please do not share the link yet.
          </p>
          <p lang="ml" className="text-[var(--text-muted)]">അഡ്മിൻ അംഗീകരിക്കുന്നതുവരെ ഈ ചോദ്യം നിങ്ങൾക്ക് മാത്രമേ കാണാൻ കഴിയൂ.</p>
        </div>
      )}
      <article className="p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <LanguageBadge language={post.language} />
          {post.type === 'ARTICLE' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              ✍️ Article
            </span>
          )}
          <span className="text-sm text-muted-foreground">{post.viewCount} views</span>
        </div>

        <DocumentLanguage lang={post.language === 'MALAYALAM' || post.language === 'MIXED' ? 'ml' : 'en'} />
        <h1 lang={post.language === 'MALAYALAM' || post.language === 'MIXED' ? 'ml' : undefined} className="text-3xl font-bold text-foreground mb-4">{post.title}</h1>

        <div className="flex items-center gap-4 mb-6 text-sm text-muted-foreground">
          <div>
            {post.author.username ? (
              <Link href={`/profile/${post.author.username}`} className="font-semibold text-foreground hover:underline">{post.author.displayName}</Link>
            ) : (
              <span className="font-semibold text-foreground">{post.author.displayName}</span>
            )}
            {post.isAnonymous && <span className="ml-2 text-xs text-[var(--text-muted)]">· posted anonymously</span>}
            <VerifiedBadge show={post.author.isVerified} />
            <p>{formatDistanceToNow(new Date(post.createdAt), {addSuffix: true})}</p>
          </div>
          {post.community && (
            <>
              <span>in</span>
              <a href={`/c/${post.community.slug}`} className="hover:text-accent">
                {post.community.name}
              </a>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          <VoteButtons targetId={post.id} targetType="POST" initialScore={post.voteScore} />
          <BookmarkButton postId={post.id} />
          <SubscribeButton postId={post.id} />
          <FollowQuestionButton postId={post.id} initialCount={post.followerCount ?? 0} />
          <span className="ml-auto self-center flex items-center gap-3"><DuplicateReportButton postId={post.id} /><ReportButton targetId={post.id} targetType="POST" /></span>
        </div>

        <div lang={post.language === 'MALAYALAM' || post.language === 'MIXED' ? 'ml' : undefined} className="prose dark:prose-invert max-w-none mb-6">
          <p className="text-foreground whitespace-pre-wrap" lang={post.language === 'MALAYALAM' ? 'ml' : post.language === 'ENGLISH' ? 'en' : undefined}>{post.body}</p>
        </div>

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {post.tags.map((tag) => (
              <a
                key={tag.tag.id}
                href={`/t/${tag.tag.slug}`}
                className="px-3 py-1 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)] text-sm hover:bg-[var(--primary)] hover:text-white transition-colors"
              >
                #{tag.tag.name}
              </a>
            ))}
          </div>
        )}

        <div className="mb-2 flex flex-wrap items-center gap-2"><ShareButtons title={post.title} path={`/q/${post.seoSlug}`} /><PrintButton /></div>

        <div className="mt-4 flex items-center gap-2">
          <AskToAnswer postId={post.id} />
          <AskFriendWhatsApp title={post.title} path={`/q/${post.seoSlug}`} highlight={answers.length === 0} />
        </div>

        <Comments postId={post.id} initialCount={post.commentCount} />
      </article>

      <div className="border-t border-border p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-foreground">
            {answers.length} {post.type === 'ARTICLE' ? (answers.length === 1 ? 'Response' : 'Responses') : (answers.length === 1 ? 'Answer' : 'Answers')}
          </h2>
          {answers.length > 1 && (
            <div className="flex gap-1 rounded-full border border-border bg-[var(--surface)] p-1 text-xs">
              {(['suggested', 'recent'] as const).map((s) => (
                <Link key={s} href={`/q/${post!.seoSlug}${s === 'recent' ? '?sort=recent' : ''}`} scroll={false}
                  className={`rounded-full px-3 py-1 ${sort === s ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'}`}>
                  {s === 'suggested' ? 'Suggested' : 'Recent'}
                </Link>
              ))}
            </div>
          )}
        </div>
        {answers.length === 0 && (
          <a href="#your-answer" className="mb-6 block rounded-xl border border-dashed border-[var(--primary)]/40 bg-[var(--primary)]/5 p-5 text-center">
            <span className="font-semibold text-[var(--primary)]">Can you answer this question?</span>
            <span className="block text-sm text-[var(--text-secondary)]">People are waiting for a good answer.</span>
          </a>
        )}

        {answers.length > 0 && <AnswerSummary postId={post!.id} />}

        <div className="space-y-6 mb-8">
          {answers.map((answer) => (
            <CollapsedAnswer key={answer.id} voteScore={answer.voteScore} qualityScore={answer.qualityScore} isAccepted={answer.isAccepted}>
              <div id={`answer-${answer.id}`} className={`rounded-xl border p-4 bg-[var(--surface)] ${answer.isAccepted ? 'border-green-600/50 ring-1 ring-green-600/20' : 'border-border'}`}>
                {answer.isAccepted && (
                  <p className="text-sm text-green-600 dark:text-green-400 mb-2 font-semibold">✓ Accepted Answer</p>
                )}
                {answer.isPinned && <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">📌 Pinned by the question author</p>}
                <div className="flex gap-3">
                  <AnswerVoting answerId={answer.id} initialVoteCount={answer.voteCount ?? 0} />
                  <div className="flex-1 min-w-0">
                    <div className="mb-3 text-sm text-muted-foreground">
                      <Link href={`/profile/${answer.author.username}`} className="font-semibold text-foreground hover:underline">{answer.author.displayName}</Link>
                      <VerifiedBadge show={answer.author.isVerified} />
                      {answer.author.reputationScore != null && answer.author.reputationScore > 0 && (
                        <ReputationBadge score={answer.author.reputationScore} size="sm" showLabel />
                      )}
                      {answer.author.profile?.credential && <span className="text-[var(--text-secondary)]"> · {answer.author.profile.credential}</span>}
                      <p className="text-xs flex items-center gap-1.5">
                        {formatDistanceToNow(new Date(answer.createdAt), { addSuffix: true })}
                        {answer.editedAt && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]" title={`Last edited ${new Date(answer.editedAt).toLocaleString()}`}>
                            ✏️ edited
                          </span>
                        )}
                      </p>
                    </div>
                    <div lang={answer.language === 'MALAYALAM' ? 'ml' : answer.language === 'ENGLISH' ? 'en' : undefined}>
                      <ReadMore text={answer.body} />
                    </div>
                    <AnswerActions answerId={answer.id} authorId={answer.author.id} body={answer.body} questionAuthorId={post.author.id} isPinned={answer.isPinned} shareSlug={post.seoSlug} questionTitle={post.title} helpfulCount={answer.helpfulCount} />
                    <AnswerEditSuggestions answerId={answer.id} authorId={answer.author.id} body={answer.body} />
                    <div className="mt-4 text-sm text-muted-foreground">
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <AcceptButton answerId={answer.id} questionAuthorId={post.author.id} accepted={answer.isAccepted} />
                        <ReportButton targetId={answer.id} targetType="ANSWER" />
                        <AnswerQuoteCard
                          answerId={answer.id}
                          authorName={answer.author.displayName}
                          questionTitle={post.title}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">{answer.viewCount ?? 0} views</span>
                    <Comments answerId={answer.id} initialCount={answer.commentCount ?? 0} />
                  </div>
                </div>
              </div>
            </CollapsedAnswer>
          ))}
        </div>

        {post.type !== 'ARTICLE' && (
          <div id="your-answer" className="scroll-mt-20 border-t border-border pt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-foreground">Your Answer</h3>
              <LockQuestionButton postId={post.id} authorId={post.author.id} isLocked={!!post.isLocked} />
            </div>
            {post.isLocked ? (
              <p className="rounded-xl bg-[var(--surface-2)] p-4 text-sm text-[var(--text-secondary)]">
                This question is locked. New answers are closed{post.lockReason ? `: ${post.lockReason}` : '.'}
              </p>
            ) : (
              <AnswerForm postId={post.id} />
            )}
          </div>
        )}
      </div>

      {related.length > 0 && (
        <section className="mx-4 mb-10 rounded-xl border border-border bg-[var(--surface)] p-5 sm:mx-6">
          <h2 className="mb-3 font-semibold text-foreground">Related questions</h2>
          <ul className="space-y-2">
            {related.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3">
                <Link href={`/q/${r.seoSlug}`} className="text-sm text-[var(--primary)] hover:underline">{r.title}</Link>
                <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--text-muted)]">{r.answerCount} answers</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
