import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/site';

const allow = ['/', '/q/', '/c/', '/t/', '/profile/', '/communities', '/tags', '/discover', '/leaderboard', '/llms.txt', '/llms-full.txt', '/feed.xml'];
const disallow = [
  '/admin/', '/api/', '/post-login',
  '/notifications', '/bookmarks', '/settings', '/me',
  '/drafts', '/for-you', '/following',
];

// AI crawlers and answer engines are named explicitly so the policy is visible: allowed on public pages, private pages stay closed.
const aiCrawlers = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-Web', 'anthropic-ai',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended',
  'Bingbot', 'CCBot', 'Meta-ExternalAgent', 'DuckAssistBot', 'MistralAI-User',
];

export default function robots(): MetadataRoute.Robots {
  const base = siteOrigin();
  return {
    rules: [
      { userAgent: '*', allow, disallow },
      { userAgent: aiCrawlers, allow, disallow },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
