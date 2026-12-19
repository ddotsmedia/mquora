import { adminFetch } from '@/lib/admin-server';
import { PageHeader, Panel } from '@/components/admin/ui';
import NotesBoard, { type StaffNote } from '@/components/admin/NotesBoard';

export default async function NotesPage() {
  const { data } = await adminFetch<{ data: StaffNote[] }>('/notes');
  return (
    <div className="space-y-6">
      <PageHeader title="Shift notes" description="A shared board for handovers between admins. Open items first." />
      <Panel><NotesBoard notes={data} /></Panel>
    </div>
  );
}
