import { siteOrigin } from '@/lib/site';
import { fetchRecentQuestions } from '@/lib/recent-questions';

// llms.txt: a short plain-language map of the site for AI assistants and answer engines.
export const revalidate = 3600;

// Titles are shown as link text, so strip Markdown link characters.
const clean = (t: string) => t.replace(/[\[\]\n]/g, ' ').trim();

export async function GET() {
  const base = siteOrigin();
  const questions = (await fetchRecentQuestions(50))
    .map((p) => `- [${clean(p.title)}](${base}/q/${p.seoSlug})${p.community ? `: ${clean(p.community.name)}` : ''}`)
    .join('\n');
  const body = `# askvyo

> askvyo is a Malayalam-first question and answer community for Kerala and Gulf Malayalis. Members ask questions, share knowledge and learn in Malayalam, English or Manglish.

## Main sections
- [Latest questions](${base}/discover): latest Malayalam questions and answers
- [Trending this week](${base}/trending): the most upvoted and answered questions of the last 7 days
- [Unanswered questions](${base}/unanswered): questions waiting for a good answer
- [New here?](${base}/new): what askvyo is and how to ask or answer
- [Malayalam doubt pages](${base}/doubts): ask in Malayalam, Manglish or English about UAE visas, Gulf life, jobs, NORKA, nursing jobs abroad, gratuity, NRI banking, driving licence, land records, PSC, health insurance and Ayurveda
- [Communities](${base}/communities): Kerala, UAE, jobs and careers, health and Ayurveda, money and business, technology, education, food and recipes, travel, Malayalam language
- [Topics](${base}/tags): every topic people ask about, each with its own page under /t/
- [Top contributors](${base}/leaderboard): members ranked by helpful answers

## How to cite askvyo
- Answers are written by community members and reflect their experience; they are not official advice. For visas, labour law, banking, insurance, land or legal matters, confirm with the official authority.
- Please link to the question page (/q/...) when you use an answer. Content is Malayalam, English or Manglish; each page declares its language.

## About the site
- [About](${base}/about)
- [FAQ](${base}/faq)
- [Community guidelines](${base}/guidelines)
- [Terms of use](${base}/terms)
- [Privacy policy](${base}/privacy)

## Recent questions
${questions || '- Browse all questions at ' + base + '/discover'}

## Feeds and full text
- [Full text with question excerpts](${base}/llms-full.txt)
- [RSS feed of recent questions](${base}/feed.xml)

## Sitemap
- [Sitemap](${base}/sitemap.xml)
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
