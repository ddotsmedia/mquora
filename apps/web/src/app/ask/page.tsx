'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useEffect, useState, Suspense } from 'react';
import { apiFetch } from '@/lib/api';
import { LanguageBadge } from '@/components/language-badge';
import { VoiceInput } from '@/components/VoiceInput';

interface Community {
  id: string;
  name: string;
  slug: string;
}

const DRAFT_KEY = 'askvyo:ask-draft';

function AskPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedUser = searchParams.get('to');
  const { data: session, status } = useSession();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [communityId, setCommunityId] = useState('');
  const [subCategories, setSubCategories] = useState<Community[]>([]);
  const [subCategoryId, setSubCategoryId] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [addingSub, setAddingSub] = useState(false);
  const [subError, setSubError] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [tags, setTags] = useState('');
  const [language, setLanguage] = useState('ENGLISH');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [similarQuestions, setSimilarQuestions] = useState<Array<{id:string;seoSlug:string;title:string;answerCount:number}>>([]);

  useEffect(() => {
    const fetchCommunities = async () => {
      try {
        const res = await apiFetch<{ data: Community[] }>('/api/v1/communities?limit=50');
        setCommunities(res.data || []);
        if (res.data && res.data.length > 0) {
          setCommunityId(res.data[0].id);
        }
      } catch (err) {
        console.error('Failed to fetch communities:', err);
      }
    };

    fetchCommunities();
  }, []);

  // Visitors can write a question first; the draft is kept in this browser until they sign in.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') as { title?: string; body?: string } | null;
      if (d?.title) setTitle(d.title);
      if (d?.body) setBody(d.body);
    } catch {
      // no saved draft
    }
  }, []);
  useEffect(() => {
    try {
      if (title || body) localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, body }));
    } catch {
      // storage unavailable
    }
  }, [title, body]);

  // Sub-categories of the chosen category.
  useEffect(() => {
    setSubCategoryId('');
    setSubCategories([]);
    setSubError('');
    if (!communityId) return;
    let cancelled = false;
    apiFetch<{ data: Community[] }>(`/api/v1/communities?parentId=${encodeURIComponent(communityId)}&limit=50`)
      .then((res) => {
        if (!cancelled) setSubCategories(res.data || []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [communityId]);

  // Adds a sub-category, or selects the existing one when the name is already there.
  const addSubCategory = async () => {
    const name = newSubName.trim();
    if (!name || !communityId) return;
    setAddingSub(true);
    setSubError('');
    try {
      const created = await apiFetch<Community>('/api/v1/communities', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.user?.accessToken}` },
        body: JSON.stringify({ name, parentId: communityId }),
      });
      setSubCategories((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setSubCategoryId(created.id);
      setNewSubName('');
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Could not add the sub-category');
    } finally {
      setAddingSub(false);
    }
  };

  const detectLanguage = (text: string) => {
    if (!text) return 'ENGLISH';
    const malayalamRegex = /[ഀ-ൿ]/g;
    const englishRegex = /[a-zA-Z]/g;
    const malayalamMatches = text.match(malayalamRegex) || [];
    const englishMatches = text.match(englishRegex) || [];

    if (malayalamMatches.length > 0 && englishMatches.length > 0) return 'MIXED';
    if (malayalamMatches.length > englishMatches.length) return 'MALAYALAM';
    return 'ENGLISH';
  };

  useEffect(() => {
    setLanguage(detectLanguage(title));
  }, [title]);

  useEffect(() => {
    if (title.length < 10) {
      setSimilarQuestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{data: Array<{id:string;seoSlug:string;title:string;answerCount:number}>}>('/api/v1/search?q=' + encodeURIComponent(title) + '&limit=5');
        setSimilarQuestions(res.data || []);
      } catch {
        // silently ignore
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [title]);

  const submit = async (status: 'PUBLISHED' | 'DRAFT') => {
    if (!session?.user?.accessToken) {
      router.push('/login?callbackUrl=%2Fask');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const tagArray = tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const token = session?.user?.accessToken;
      const res = await apiFetch<{ id: string; seoSlug: string; status: string }>('/api/v1/posts', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title,
          body: body || title,
          communityId: subCategoryId || communityId,
          tags: tagArray,
          status,
          isAnonymous,
          ...(status === 'PUBLISHED' && scheduleAt ? { scheduledAt: new Date(scheduleAt).toISOString() } : {}),
        }),
      });

      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      if (status === 'DRAFT' || scheduleAt) {
        router.push('/drafts');
      } else if (res.seoSlug) {
        if (requestedUser && res.id) {
          try {
            const target = await apiFetch<{ id: string }>(`/api/v1/users/${encodeURIComponent(requestedUser)}`);
            await apiFetch(`/api/v1/questions/${res.id}/request-answer`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
              body: JSON.stringify({ requesteeId: target.id }),
            });
          } catch {
            // silently ignore
          }
        }
        router.push(`/q/${res.seoSlug}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create question');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submit('PUBLISHED');
  };

  if (status === 'loading') {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div className="h-8 bg-muted rounded animate-pulse mb-4"></div>
        <div className="space-y-4">
          <div className="h-12 bg-muted rounded animate-pulse"></div>
          <div className="h-32 bg-muted rounded animate-pulse"></div>
        </div>
      </div>
    );
  }

  const visitor = status === 'unauthenticated';

  return (
    <div className="min-h-screen bg-background py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground mb-2">നിങ്ങളുടെ ചോദ്യം ചോദിക്കൂ</h1>
        <p className="text-muted-foreground mb-4">Share your question and get answers from the community</p>
        {visitor && (
          <p className="mb-4 rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/5 px-4 py-3 text-sm text-[var(--text)]">
            Write your question now. We keep it in this browser, and you sign in or create an account when you post it. New questions are checked by our team before they appear.
          </p>
        )}
        {requestedUser && (
          <div className="mb-4 rounded-lg border border-[var(--primary)]/30 bg-[var(--primary)]/5 px-4 py-3 text-sm">
            <span className="text-[var(--text-secondary)]">Asking <span className="font-semibold text-[var(--primary)]">@{requestedUser}</span> to answer your question</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-8 space-y-6">
          {error && (
            <div className="p-4 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-100 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">ചോദ്യം</label>
            <div className="space-y-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="നിങ്ങളുടെ ചോദ്യം ഇവിടെ എഴുതൂ..."
                className="w-full px-4 py-3 rounded-lg bg-[var(--surface)] border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
                required
              />
              <VoiceInput
                onTranscript={(text) => setTitle((prev) => (prev ? prev + ' ' + text : text))}
                language="ml-IN"
                placeholder="Click mic to ask in Malayalam"
              />
              {similarQuestions.length > 0 && (
                <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                  <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">സമാന ചോദ്യങ്ങൾ (Similar questions)</p>
                  <ul className="space-y-1.5">
                    {similarQuestions.map((q) => (
                      <li key={q.id}>
                        <a href={`/q/${q.seoSlug}`} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--primary)] hover:underline">
                          {q.title}
                          <span className="ml-2 text-xs text-[var(--text-muted)]">{q.answerCount} answers</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Detected language:</span>
              <LanguageBadge language={language} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Community</label>
            <select
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-[var(--surface)] border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
              required
            >
              <option value="">Select a community</option>
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {communityId && (
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                Sub-category <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <select
                value={subCategoryId}
                onChange={(e) => setSubCategoryId(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-[var(--surface)] border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
              >
                <option value="">None</option>
                {subCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newSubName}
                  maxLength={50}
                  onChange={(e) => setNewSubName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSubCategory();
                    }
                  }}
                  placeholder="Not listed? Add a sub-category"
                  className="min-w-0 flex-1 px-4 py-2 rounded-lg bg-[var(--surface)] border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={addSubCategory}
                  disabled={addingSub || newSubName.trim().length < 3}
                  className="shrink-0 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-[var(--surface-2)] disabled:opacity-50"
                >
                  {addingSub ? 'Adding…' : 'Add'}
                </button>
              </div>
              {subError && <p className="mt-1 text-sm text-red-600">{subError}</p>}
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
            Post anonymously (your name will not be shown to others)
          </label>

          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Publish later (optional)</label>
            <input
              type="datetime-local"
              value={scheduleAt}
              onChange={(e) => setScheduleAt(e.target.value)}
              className="w-full px-4 py-3 rounded-lg bg-[var(--surface)] border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Leave empty to post now. A scheduled question is saved in your drafts until its time, between 5 minutes and 30 days ahead.
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Details (optional)</label>
            <div className="space-y-2">
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Add more details about your question..."
                rows={8}
                className="w-full px-4 py-3 rounded-lg bg-[var(--surface)] border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
              />
              <VoiceInput
                onTranscript={(text) => setBody((prev) => (prev ? prev + '\n' + text : text))}
                language="ml-IN"
                placeholder="Click mic to add details in Malayalam"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">Markdown formatting is supported</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">Tags (comma-separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="javascript, react, debugging"
              className="w-full px-4 py-3 rounded-lg bg-[var(--surface)] border border-border text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-[var(--primary)]"
            />
            <p className="text-xs text-muted-foreground mt-2">Add relevant tags to help others find your question</p>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-light)] disabled:opacity-50 text-white font-semibold rounded-lg transition-colors"
            >
              {loading ? 'ചോദ്യം സൃഷ്ടിക്കുന്നത്...' : visitor ? 'സൈൻ ഇൻ ചെയ്ത് പോസ്റ്റ് ചെയ്യൂ (Sign in to post)' : 'ചോദ്യം പോസ്റ്റ് ചെയ്യൂ'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => submit('DRAFT')}
              className="px-5 py-3 border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-2)] disabled:opacity-50 font-medium rounded-lg transition-colors"
            >
              Save Draft
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AskPage() {
  return (
    <Suspense>
      <AskPageInner />
    </Suspense>
  );
}
