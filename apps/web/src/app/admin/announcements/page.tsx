import { adminFetch } from '@/lib/admin-server';
import { EmptyState, PageHeader, Panel, formatDate } from '@/components/admin/ui';
import AnnouncementForm from '@/components/admin/AnnouncementForm';
import ActionButton from '@/components/admin/ActionButton';
import { cancelAnnouncementAction } from '@/app/admin/actions';

type Row = {
  id: string;
  createdAt: string;
  actor: { username: string } | null;
  metadata: { title?: string; body?: string; link?: string | null; audience?: string; recipients?: number } | null;
};

export default async function AnnouncementsPage() {
  const [{ data }, scheduled, comms] = await Promise.all([
    adminFetch<{ data: Row[] }>('/announcements'),
    adminFetch<{ data: (Omit<Row, 'metadata'> & { metadata: { title?: string; sendAt?: string; audience?: string } | null })[] }>('/announcements/scheduled'),
    adminFetch<{ data: { id: string; name: string }[] }>('/communities', { query: { limit: 100 } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Announcements" description="Send an in-app notification to every user, to staff, or to the members of one community." />
      <div className="grid gap-6 xl:grid-cols-5">
        <Panel title="New announcement" className="xl:col-span-3">
          <AnnouncementForm communities={comms.data.map((c) => ({ id: c.id, name: c.name }))} />
        </Panel>
        <div className="space-y-6 xl:col-span-2">
        {scheduled.data.length > 0 && (
          <Panel title="Scheduled">
            <ul className="space-y-3">
              {scheduled.data.map((a) => (
                <li key={a.id} className="rounded-xl bg-[var(--surface-2)] p-4">
                  <p className="font-medium">{a.metadata?.title}</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Sends {a.metadata?.sendAt ? new Date(a.metadata.sendAt).toLocaleString('en-GB', { timeZone: 'Asia/Dubai' }) : '–'} (Gulf time) · {a.metadata?.audience === 'STAFF' ? 'Staff' : a.metadata?.audience === 'COMMUNITY' ? 'One community' : 'All users'}
                  </p>
                  <div className="mt-3"><ActionButton label="Cancel" confirm="Cancel this announcement?" variant="danger" run={cancelAnnouncementAction.bind(null, a.id)} /></div>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title="Recently sent">
          {data.length ? (
            <ul className="space-y-4">
              {data.map((a) => (
                <li key={a.id} className="rounded-xl bg-[var(--surface-2)] p-4">
                  <p className="font-medium">{a.metadata?.title}</p>
                  <p className="mt-1 line-clamp-3 text-sm text-[var(--text-secondary)]">{a.metadata?.body}</p>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    {formatDate(a.createdAt)} · {a.metadata?.audience === 'STAFF' ? 'Staff' : 'All users'} ·{' '}
                    {(a.metadata?.recipients ?? 0).toLocaleString()} recipients · by {a.actor?.username ?? 'system'}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing sent yet" />
          )}
        </Panel>
        </div>
      </div>
    </div>
  );
}
