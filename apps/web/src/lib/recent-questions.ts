import { serverApiFetch } from '@/lib/api';

export type RecentQuestion = {
  title: string;
  seoSlug: string;
  body?: string;
  answerCount?: number;
  createdAt?: string;
  community?: { name: string } | null;
};

// Shared by llms.txt, llms-full.txt and feed.xml. Returns [] when the API is down so static parts still render.
export async function fetchRecentQuestions(limit = 50): Promise<RecentQuestion[]> {
  try {
    const res = await serverApiFetch<{ data: RecentQuestion[] }>(`/api/v1/posts?limit=${limit}`);
    return (res.data ?? []).filter((p) => p.seoSlug && p.title);
  } catch {
    return [];
  }
}

// Plain-text excerpt of a question body for feeds and AI-readable text.
export function excerpt(body: string | undefined, max = 300): string {
  return (body ?? '').replace(/[*#>`_\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
