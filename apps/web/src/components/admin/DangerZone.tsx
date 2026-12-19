'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { deleteUserAction } from '@/app/admin/actions';

// Closing an account needs the username typed in, so it cannot be done by a stray click.
export default function DangerZone({ userId, username }: { userId: string; username: string }) {
  const [typed, setTyped] = useState('');
  const [removeContent, setRemoveContent] = useState(true);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-3 text-sm">
      <p className="text-[var(--text-secondary)]">
        Closes the account: they are signed out everywhere and can no longer log in. Their rows stay in the database so reports and history still make sense.
      </p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={removeContent} onChange={(e) => setRemoveContent(e.target.checked)} />
        <span>Also remove everything they posted (questions, answers, comments)</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={`Type ${username} to confirm`}
          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[var(--text)]"
        />
        <button
          type="button"
          disabled={pending || typed.trim() !== username}
          onClick={() =>
            startTransition(async () => {
              const res = await deleteUserAction(userId, removeContent);
              if (res.ok) toast.success(res.message);
              else toast.error(res.message);
            })
          }
          className="rounded-lg bg-red-600/90 px-3 py-1.5 font-medium text-white hover:bg-red-600 disabled:opacity-50"
        >
          {pending ? 'Working…' : 'Delete account'}
        </button>
      </div>
    </div>
  );
}
