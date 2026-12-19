import { adminFetch, getLiveRole } from '@/lib/admin-server';
import { PageHeader, Panel } from '@/components/admin/ui';
import SettingsForm, { type SettingRow } from '@/components/admin/SettingsForm';
import { isSuperAdminRole } from '@/lib/roles';

const exports = [
  { href: '/admin/export/users', label: 'Users', note: 'Everyone with an account, with role and status' },
  { href: '/admin/export/posts', label: 'Questions', note: 'All questions with author, community and counts' },
  { href: '/admin/export/reports', label: 'Reports', note: 'Every report and how it was resolved' },
  { href: '/admin/export/audit', label: 'Audit log', note: 'All admin and moderator actions' },
];

export default async function SettingsPage() {
  const [settings, role] = await Promise.all([adminFetch<SettingRow[]>('/settings'), getLiveRole()]);
  const canEdit = isSuperAdminRole(role);

  return (
    <div className="space-y-6">
      <PageHeader title="Site settings" description="Rules the site follows. Changes apply within about 30 seconds and are logged in the audit trail." />

      <Panel title="Rules" action={<span className="text-xs text-[var(--text-muted)]">{canEdit ? 'Super admins can edit' : 'Read-only: only super admins can change these'}</span>}>
        <SettingsForm settings={settings} canEdit={canEdit} />
      </Panel>

      <Panel title="Download data">
        <ul className="divide-y divide-[var(--border)]">
          {exports.map((e) => (
            <li key={e.href} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium">{e.label}</p>
                <p className="text-xs text-[var(--text-muted)]">{e.note}</p>
              </div>
              <a href={e.href} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--surface-2)]">Download CSV</a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-[var(--text-muted)]">Each download is recorded in the audit log. The files hold personal data, so keep them private.</p>
      </Panel>
    </div>
  );
}
