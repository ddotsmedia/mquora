import { createApiUrl } from '@/lib/api';

// The push public key is set when the web app is built, which CI does not do, so ask the API for it when it is missing.
export async function getVapidPublicKey(): Promise<string> {
  const built = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (built) return built;
  const res = await fetch(createApiUrl('/api/v1/notifications/vapid-key'));
  const data = (await res.json().catch(() => null)) as { key?: string | null } | null;
  if (!res.ok || !data?.key) throw new Error('Push notifications are not set up on the server');
  return data.key;
}
