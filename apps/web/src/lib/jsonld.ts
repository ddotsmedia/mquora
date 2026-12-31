import { siteOrigin } from '@/lib/site';

// Small helpers for page-level structured data. Output goes through JSON.stringify and a '<' escape (see jsonLdString).
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

export function breadcrumbLd(trail: Array<{ name: string; path: string }>) {
  const origin = siteOrigin();
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: `${origin}${t.path}` })),
  };
}

/** CollectionPage for list pages (trending, unanswered, doubt hubs). Malayalam-first, speakable headline and intro. */
export function collectionLd(opts: { name: string; description: string; path: string; items?: Array<{ name: string; path: string }> }) {
  const origin = siteOrigin();
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: opts.name,
    description: opts.description,
    url: `${origin}${opts.path}`,
    inLanguage: ['ml', 'en'],
    isPartOf: { '@type': 'WebSite', name: 'askvyo', url: origin },
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', 'h1 + p'] },
    ...(opts.items?.length
      ? {
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: opts.items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: `${origin}${it.path}` })),
          },
        }
      : {}),
  };
}
