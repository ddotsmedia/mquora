import { auth } from '@/auth';
import { isAdminRole } from '@/lib/roles';

// Streams a CSV from the API with the admin's token (the browser never sees the token).
export const dynamic = 'force-dynamic';

const ORIGIN = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3024')
  .replace(/\/api\/v1\/?$/, '')
  .replace(/\/$/, '');

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!['posts', 'reports', 'audit', 'summary'].includes(kind)) return new Response('Not found', { status: 404 });
  const session = await auth();
  const token = session?.user?.accessToken;
  if (!token || !isAdminRole(session?.user?.role)) return new Response('Forbidden', { status: 403 });

  const res = await fetch(`${ORIGIN}/api/v1/admin/export/${kind}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!res.ok) return new Response(`Export failed (${res.status})`, { status: res.status });

  const date = new Date().toISOString().slice(0, 10);
  return new Response(res.body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="askvyo-${kind}-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
