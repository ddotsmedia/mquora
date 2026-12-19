'use client';

import BulkForm, { type BulkOption } from './BulkForm';
import { bulkUsersAction } from '@/app/admin/actions';

const all: Record<string, BulkOption> = {
  BAN: { value: 'BAN', label: 'Suspend', danger: true, days: true, needsReason: true, confirm: 'Suspend {n} user(s)?' },
  UNBAN: { value: 'UNBAN', label: 'Lift suspension' },
  VERIFY: { value: 'VERIFY', label: 'Mark as verified' },
  APPROVE: { value: 'APPROVE', label: 'Approve' },
};

export default function BulkUsersForm({ actions, children }: { actions: ('BAN' | 'UNBAN' | 'VERIFY' | 'APPROVE')[]; children: React.ReactNode }) {
  return (
    <BulkForm
      options={actions.map((a) => all[a])}
      run={(action, ids, x) => bulkUsersAction(action as 'BAN', ids, { days: x.days, reason: x.reason })}
    >
      {children}
    </BulkForm>
  );
}
