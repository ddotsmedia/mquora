import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { cookies } from 'next/headers';
import './types/auth';

type User = {
  id: string;
  email: string;
  name: string;
  image?: string;
  accessToken: string;
  refreshToken?: string;
  role: string;
};

const API = process.env.API_INTERNAL_URL || 'http://localhost:3041';
const ACCESS_TTL_MS = 10 * 60 * 1000; // API access tokens live 15m; renew at 10m so the page's 2-minute session poll swaps it in well before it expires

// Gets a fresh API access token. Returns null if the refresh token is no longer valid.
async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string } | null> {
  try {
    const res = await fetch(`${API}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { accessToken?: string; refreshToken?: string };
    return data.accessToken && data.refreshToken ? { accessToken: data.accessToken, refreshToken: data.refreshToken } : null;
  } catch {
    return null;
  }
}

// The visitor's address as seen by nginx. nginx appends it as the last X-Forwarded-For entry,
// so that entry cannot be forged by the client (earlier entries can).
function clientIp(headers: Headers): string {
  const parts = (headers.get('x-forwarded-for') || '').split(',').map((s) => s.trim()).filter(Boolean);
  return parts[parts.length - 1] || '';
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      async authorize(credentials, request) {
        if (!credentials.email || !credentials.password) return null;
        const totp = typeof credentials.totp === 'string' ? credentials.totp.trim() : '';
        const remember = credentials.remember === 'on' || credentials.remember === 'true';
        // The trusted-device cookie lets this browser skip the 2FA code (set after a correct code, 30 days).
        let deviceToken = '';
        try { deviceToken = (await cookies()).get('askvyo_td')?.value ?? ''; } catch { /* no request context */ }

        let res: Response;
        try {
          res = await fetch(`${API}/api/v1/auth/login`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Internal-Secret': process.env.INTERNAL_API_SECRET || '',
              'X-Client-IP': clientIp(request.headers),
            },
            // API rejects unknown fields (csrfToken etc.), so send only these two
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
              ...(totp ? { totp } : {}),
              ...(deviceToken ? { deviceToken } : {}),
              ...(remember && totp ? { rememberDevice: true } : {}),
            }),
            cache: 'no-store',
          });
        } catch (err) {
          console.error('[auth] authorize fetch error — API unreachable?', err);
          return null;
        }

        if (!res.ok) {
          const body = await res.json().catch(() => ({})) as { message?: string };
          const msg = typeof body.message === 'string' ? body.message : '';
          console.error('[auth] authorize login failed:', res.status, msg);
          if (res.status === 401 && (msg === 'TWO_FACTOR_REQUIRED' || msg === 'INVALID_TWO_FACTOR_CODE')) {
            throw new Error(msg);
          }
          if (res.status === 403 && msg.toLowerCase().includes('pending')) {
            // Throw so NextAuth propagates an CredentialsSignin error with a distinguishable cause
            throw new Error('PENDING_APPROVAL');
          }
          return null;
        }
        const data = await res.json();
        if (data.trustedDevice?.token) {
          try {
            (await cookies()).set('askvyo_td', data.trustedDevice.token, {
              httpOnly: true,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
              path: '/',
              maxAge: Math.floor((data.trustedDevice.maxAgeMs ?? 0) / 1000),
            });
          } catch { /* the device is simply not remembered */ }
        }
        const user: User = {
          id: data.user.id,
          email: data.user.email,
          name: data.user.displayName,
          image: undefined,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          role: data.user.role,
        };
        return user;
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
    // Google One Tap: credential is a signed JWT from Google Identity Services
    Credentials({
      id: 'google-one-tap',
      name: 'Google One Tap',
      credentials: { credential: { type: 'text' } },
      async authorize(credentials) {
        if (!credentials?.credential) return null;
        try {
          // Send the Google-issued JWT to our API which verifies it with Google's public keys
          const res = await fetch(`${API}/api/v1/auth/google-one-tap`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: credentials.credential }),
            cache: 'no-store',
          });
          if (!res.ok) return null;
          const data = await res.json() as {
            accessToken: string;
            refreshToken: string;
            user: { id: string; email: string; displayName: string; role: string };
          };
          return {
            id: data.user.id,
            email: data.user.email,
            name: data.user.displayName,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            role: data.user.role,
          } as User;
        } catch {
          return null;
        }
      },
    }),
  ],
  pages: { signIn: '/login' },
  callbacks: {
    async signIn({ user, account, profile }) {
      // OAuth providers: exchange the NextAuth user for real API tokens
      if (account?.provider && account.provider !== 'credentials') {
        // Only trust a Google address Google itself has verified; otherwise someone could claim another person's email.
        if (account.provider === 'google' && (profile as { email_verified?: boolean } | undefined)?.email_verified !== true) return false;
        try {
          const res = await fetch(`${API}/api/v1/auth/oauth-signin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': process.env.INTERNAL_API_SECRET || '' },
            body: JSON.stringify({
              email: user.email,
              name: user.name || user.email,
              image: user.image,
              provider: account.provider,
            }),
            cache: 'no-store',
          });
          if (!res.ok) {
            const body = await res.text().catch(() => '');
            console.error('[auth] oauth-signin failed:', res.status, body);
            return false;
          }
          const data = await res.json() as { accessToken: string; refreshToken: string; user: { id: string; email: string; username: string; displayName: string; role: string } };
          // Stash tokens on the user object so the jwt callback can pick them up
          (user as User).accessToken = data.accessToken;
          (user as User).refreshToken = data.refreshToken;
          (user as User).role = data.user.role;
          user.id = data.user.id;
          user.name = data.user.displayName;
        } catch {
          return false;
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.accessToken = (user as User).accessToken;
        token.refreshToken = (user as User).refreshToken;
        token.role = (user as User).role;
        token.accessTokenExpires = Date.now() + ACCESS_TTL_MS;
        delete token.error;
        return token;
      }
      if (typeof token.accessTokenExpires === 'number' && Date.now() < token.accessTokenExpires) return token;
      // Access token expired: renew it, or mark the session invalid so pages send the user to log in.
      const fresh = typeof token.refreshToken === 'string' ? await refreshAccessToken(token.refreshToken) : null;
      if (!fresh) {
        token.error = 'RefreshFailed';
        delete token.accessToken;
        return token;
      }
      token.accessToken = fresh.accessToken;
      token.refreshToken = fresh.refreshToken; // refresh tokens rotate on every use
      token.accessTokenExpires = Date.now() + ACCESS_TTL_MS;
      delete token.error;
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (token.sub) session.user.id = token.sub;
        session.user.accessToken = token.accessToken as string | undefined;
        session.user.role = token.role as string;
      }
      if (token.error) session.error = token.error as string;
      return session;
    },
  },
});

