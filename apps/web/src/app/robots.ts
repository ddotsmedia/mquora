import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const base = siteOrigin();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/q/', '/c/', '/t/', '/profile/', '/communities', '/tags', '/discover', '/leaderboard'],
        disallow: [
          '/admin/', '/api/', '/post-login',
          '/notifications', '/bookmarks', '/settings', '/me',
          '/drafts', '/for-you', '/following',
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
