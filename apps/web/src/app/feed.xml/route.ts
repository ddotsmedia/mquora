import { siteOrigin } from '@/lib/site';
import { excerpt, fetchRecentQuestions } from '@/lib/recent-questions';

// RSS 2.0 feed of recent questions, linked from every page via <link rel="alternate">.
export const revalidate = 3600;

const esc = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function GET() {
  const base = siteOrigin();
  const items = (await fetchRecentQuestions(50))
    .map((p) => {
      const url = `${base}/q/${p.seoSlug}`;
      const pubDate = p.createdAt ? new Date(p.createdAt).toUTCString() : '';
      return `    <item>
      <title>${esc(p.title)}</title>
      <link>${esc(url)}</link>
      <guid isPermaLink="true">${esc(url)}</guid>${pubDate ? `\n      <pubDate>${pubDate}</pubDate>` : ''}${p.community ? `\n      <category>${esc(p.community.name)}</category>` : ''}
      <description>${esc(excerpt(p.body) || p.title)}${typeof p.answerCount === 'number' ? esc(` (${p.answerCount} answers)`) : ''}</description>
    </item>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>askvyo — recent questions</title>
    <link>${esc(base)}</link>
    <description>Latest Malayalam questions and answers from the askvyo community.</description>
    <language>en</language>
    <atom:link href="${esc(base)}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
