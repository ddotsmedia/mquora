'use client';

import BulkForm from './BulkForm';
import { bulkContentAction, bulkReportsAction } from '@/app/admin/actions';

export function BulkContentForm({ children }: { children: React.ReactNode }) {
  return (
    <BulkForm
      options={[
        { value: 'REMOVE', label: 'Remove', danger: true, confirm: 'Remove {n} post(s) from the public site?' },
        { value: 'RESTORE', label: 'Restore' },
      ]}
      run={(action, ids) => bulkContentAction(action as 'REMOVE', ids)}
    >
      {children}
    </BulkForm>
  );
}

export function BulkReportsForm({ children }: { children: React.ReactNode }) {
  return (
    <BulkForm
      options={[
        { value: 'DISMISS', label: 'Dismiss' },
        { value: 'WARN', label: 'Warn & resolve' },
        { value: 'REMOVE', label: 'Remove content', danger: true, confirm: 'Remove the content of {n} report(s) and resolve them?' },
      ]}
      run={(action, ids) => bulkReportsAction(action as 'DISMISS', ids)}
    >
      {children}
    </BulkForm>
  );
}
