import { MetadataRoute } from 'next';
import { serverApiFetch } from '@/lib/api';
import { siteOrigin } from '@/lib/site';
import { DOUBT_PAGES } from '@/lib/doubt-pages';

interface Post { id: string; seoSlug: string; createdAt: string; updatedAt?: string }
interface Community { id: string; slug: string; createdAt: string; updatedAt?: string }
interface Tag { id: string; slug: string; updatedAt?: string }

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteOrigin();

  const staticPages: MetadataRoute.Sitemap = [
    // No lastModified on static pages: a fresh timestamp on every build tells crawlers nothing.
    { url: base, changeFrequency: 'daily', priority: 1 },
    ...['/communities', '/discover', '/trending', '/unanswered', '/new', '/leaderboard', '/tags', '/about', '/faq', '/guidelines', '/privacy', '/terms'].map((p) => ({
      url: `${base}${p}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...['/doubts', ...DOUBT_PAGES.map((p) => `/doubts/${p.slug}`)].map((p) => ({
      url: `${base}${p}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];

  const postEntries: MetadataRoute.Sitemap = [];
  const communityEntries: MetadataRoute.Sitemap = [];
  const tagEntries: MetadataRoute.Sitemap = [];

  try {
    // Paginate all published posts. Sitemap protocol allows 50,000 URLs per file.
    let cursor: string | undefined;
    let complete = false;
    for (let i = 0; i < 50; i++) {
      const url = `/api/v1/posts?limit=100${cursor ? `&cursor=${cursor}` : ''}`;
      const res = await serverApiFetch<{ data: Post[]; nextCursor: string | null }>(url);
      res.data.forEach((p) =>
        postEntries.push({
          url: `${base}/q/${p.seoSlug}`,
          lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(p.createdAt),
          changeFrequency: 'weekly',
          priority: 0.9,
        }),
      );
      if (!res.nextCursor) {
        complete = true;
        break;
      }
      cursor = res.nextCursor;
    }
    if (!complete) console.warn('[sitemap] post list truncated at 5000 URLs');
  } catch (error) {
    console.error('[sitemap] posts failed; sitemap is partial', error);
  }

  try {
    const [top, subs] = await Promise.all([
      serverApiFetch<{ data: Community[] }>('/api/v1/communities?limit=200'),
      serverApiFetch<{ data: Community[] }>('/api/v1/communities?parentId=*&limit=200').catch(() => ({ data: [] as Community[] })),
    ]);
    const res = { data: [...top.data, ...subs.data] };
    res.data.forEach((c) =>
      communityEntries.push({
        url: `${base}/c/${c.slug}`,
        lastModified: c.updatedAt ? new Date(c.updatedAt) : new Date(c.createdAt),
        changeFrequency: 'daily',
        priority: 0.7,
      }),
    );
  } catch (error) {
    console.error('[sitemap] communities failed; sitemap is partial', error);
  }

  try {
    const res = await serverApiFetch<{ data: Tag[] }>('/api/v1/tags?limit=200');
    res.data.forEach((t) =>
      tagEntries.push({
        url: `${base}/t/${t.slug}`,
        lastModified: t.updatedAt ? new Date(t.updatedAt) : undefined,
        changeFrequency: 'daily',
        priority: 0.6,
      }),
    );
  } catch (error) {
    console.error('[sitemap] tags failed; sitemap is partial', error);
  }

  return [...staticPages, ...postEntries, ...communityEntries, ...tagEntries];
}
