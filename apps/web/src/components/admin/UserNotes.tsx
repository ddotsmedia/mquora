'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { addUserNoteAction, warnUserAction, type ActionResult } from '@/app/admin/actions';

// One text box that either saves a private staff note or sends a formal warning to the user.
export default function UserNotes({ userId, canWarn }: { userId: string; canWarn: boolean }) {
  const [text, setText] = useState('');
  const [pending, startTransition] = useTransition();

  function submit(kind: 'note' | 'warn') {
    if (!text.trim()) return;
    startTransition(async () => {
      const res: ActionResult = kind === 'note' ? await addUserNoteAction(userId, text) : await warnUserAction(userId, text);
      if (res.ok) {
        toast.success(res.message);
        setText('');
      } else toast.error(res.message);
    });
  }

  return (
    <div className="space-y-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={1000}
        rows={3}
        placeholder="Write a private note for staff, or a warning the user will see…"
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || !text.trim()}
          onClick={() => submit('note')}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50"
        >
          Save private note
        </button>
        {canWarn && (
          <button
            type="button"
            disabled={pending || !text.trim()}
            onClick={() => submit('warn')}
            className="rounded-lg bg-amber-600/90 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
          >
            Send warning to user
          </button>
        )}
      </div>
    </div>
  );
}
