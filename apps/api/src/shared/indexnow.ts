// Tells Bing and Yandex a question page is new or changed. Fire and forget: failures are ignored.
export async function pingIndexNow(seoSlug: string): Promise<void> {
  const siteUrl = process.env.SITE_URL || process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_API_URL?.replace('/api', '');
  const key = process.env.INDEXNOW_KEY;
  if (!siteUrl || !key) return;

  const url = `${siteUrl}/q/${seoSlug}`;
  const host = new URL(siteUrl).host;
  const endpoints = ['https://www.bing.com/indexnow', 'https://yandex.com/indexnow'];

  for (const endpoint of endpoints) {
    await fetch(`${endpoint}?url=${encodeURIComponent(url)}&key=${encodeURIComponent(key)}`, {
      method: 'GET',
      headers: { host },
    }).catch(() => undefined);
  }
}
