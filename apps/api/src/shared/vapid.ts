import { createECDH, createHash } from 'crypto';

// Web push (VAPID) keys. Uses VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY when both are set; otherwise a key pair is
// derived from the server's JWT secret, so it is the same on every deploy and push works without extra setup.
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

let cached: VapidKeys | null | undefined;

export function getVapidKeys(): VapidKeys | null {
  if (cached !== undefined) return cached;
  const subject = process.env.VAPID_SUBJECT || 'mailto:support@askvyo.com';
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (pub && priv) return (cached = { publicKey: pub, privateKey: priv, subject });

  const secret = process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return (cached = null);
  for (let i = 0; i < 8; i++) {
    const seed = createHash('sha256').update(`askvyo-vapid:${i}:${secret}`).digest();
    try {
      const ecdh = createECDH('prime256v1');
      ecdh.setPrivateKey(seed);
      return (cached = { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: seed.toString('base64url'), subject });
    } catch {
      // The seed was outside the curve order (very rare): try the next one.
    }
  }
  return (cached = null);
}
