import { createHmac, timingSafeEqual } from 'crypto';
import { getJwtSecret } from './jwt-secret';

// "Trust this device": after a correct 2FA code the member can skip the code on that browser for 30 days.
// The token is stateless: userId.expiry.signature. The signing key is built from the member's password hash
// and 2FA state, so changing the password, or turning 2FA off and on again, cancels every trusted device.
export const TRUSTED_DEVICE_DAYS = 30;
export const TRUSTED_DEVICE_MS = TRUSTED_DEVICE_DAYS * 24 * 60 * 60 * 1000;

type Subject = { id: string; passwordHash?: string | null; totpSecret?: string | null; totpEnabledAt?: Date | null };

const sign = (u: Subject, exp: number): string => {
  const key = createHmac('sha256', getJwtSecret())
    .update(`trusted-device|${u.passwordHash ?? ''}|${u.totpSecret ?? ''}|${u.totpEnabledAt?.toISOString() ?? ''}`)
    .digest();
  return createHmac('sha256', key).update(`${u.id}.${exp}`).digest('base64url');
};

export function issueTrustedDevice(u: Subject): { token: string; maxAgeMs: number } {
  const exp = Date.now() + TRUSTED_DEVICE_MS;
  return { token: `${u.id}.${exp}.${sign(u, exp)}`, maxAgeMs: TRUSTED_DEVICE_MS };
}

export function isTrustedDevice(u: Subject, token: string | undefined): boolean {
  if (!token || token.length > 300 || !u.totpEnabledAt) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== u.id) return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Date.now() || exp > Date.now() + TRUSTED_DEVICE_MS + 60_000) return false;
  const want = Buffer.from(sign(u, exp));
  const got = Buffer.from(parts[2]);
  return want.length === got.length && timingSafeEqual(want, got);
}
