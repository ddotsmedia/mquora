import { siteOrigin } from '@/lib/site';
import { serverApiFetch } from '@/lib/api';

// llms.txt: a short plain-language map of the site for AI assistants and answer engines.
export const revalidate = 3600;

type RecentPost = { title: string; seoSlug: string; community?: { name: string } | null };

// Titles are shown as link text, so strip Markdown link characters.
const clean = (t: string) => t.replace(/[\[\]\n]/g, ' ').trim();

export async function GET() {
  const base = siteOrigin();
  let recent: RecentPost[] = [];
  try {
    const res = await serverApiFetch<{ data: RecentPost[] }>('/api/v1/posts?limit=50');
    recent = res.data ?? [];
  } catch {
    recent = []; // the static map below still works if the API is down
  }
  const questions = recent
    .filter((p) => p.seoSlug && p.title)
    .map((p) => `- [${clean(p.title)}](${base}/q/${p.seoSlug})${p.community ? `: ${clean(p.community.name)}` : ''}`)
    .join('\n');
  const body = `# askvyo

> askvyo is a Malayalam-first question and answer community for Kerala and Gulf Malayalis. Members ask questions, share knowledge and learn in Malayalam, English or Manglish.

## Main sections
- [Trending and unanswered questions](${base}/discover): latest Malayalam questions and answers
- [Malayalam doubt pages](${base}/doubts): ask in Malayalam, Manglish or English about UAE visas, Gulf life, jobs and Ayurveda
- [Communities](${base}/communities): Kerala, UAE, jobs and careers, health and Ayurveda, money and business, technology, education, food and recipes, travel, Malayalam language
- [Topics](${base}/tags): every topic people ask about, each with its own page under /t/
- [Top contributors](${base}/leaderboard): members ranked by helpful answers

## About the site
- [About](${base}/about)
- [Community guidelines](${base}/guidelines)
- [Terms of use](${base}/terms)
- [Privacy policy](${base}/privacy)

## Recent questions
${questions || '- Browse all questions at ' + base + '/discover'}

## Sitemap
- [Sitemap](${base}/sitemap.xml)
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
