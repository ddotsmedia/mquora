import { siteOrigin } from '@/lib/site';
import { excerpt, fetchRecentQuestions } from '@/lib/recent-questions';

// llms-full.txt: the same map as llms.txt, plus a text excerpt of each recent question for answer engines.
export const revalidate = 3600;

export async function GET() {
  const base = siteOrigin();
  const questions = await fetchRecentQuestions(50);
  const sections = questions
    .map((p) => {
      const meta = [
        p.community ? `Community: ${p.community.name}` : null,
        typeof p.answerCount === 'number' ? `Answers: ${p.answerCount}` : null,
        p.createdAt ? `Asked: ${p.createdAt.slice(0, 10)}` : null,
      ].filter(Boolean).join(' | ');
      return `### ${p.title.replace(/\n/g, ' ')}\nURL: ${base}/q/${p.seoSlug}${meta ? `\n${meta}` : ''}${excerpt(p.body) ? `\nExcerpt: ${excerpt(p.body)}` : ''}`;
    })
    .join('\n\n');
  const body = `# askvyo (full text)

> askvyo is a Malayalam-first question and answer community for Kerala and Gulf Malayalis. Questions and answers are written in Malayalam, English or Manglish.

Short map: ${base}/llms.txt
Recent questions feed (RSS): ${base}/feed.xml

## About the community
- Topics: Kerala, UAE and Gulf life, jobs and careers, health and Ayurveda, money and business, technology, education, food and recipes, travel, Malayalam language.
- Every question has its own page with the answers ranked by votes; accepted answers are marked.
- Content is user-written. Check the question page for the date and the number of answers before relying on it.

## Recent questions
${sections || `Browse all questions at ${base}/discover`}
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
