'use client';

import { useState } from 'react';
import { Field, SubmitButton, inputCls, useSubmit } from './forms';
import ActionButton from './ActionButton';
import { addNoteAction, deleteNoteAction, toggleNoteAction } from '@/app/admin/actions';

export type StaffNote = { id: string; text: string; author: string; done: boolean; createdAt: string };

export default function NotesBoard({ notes }: { notes: StaffNote[] }) {
  const [text, setText] = useState('');
  const { pending, submit } = useSubmit();
  return (
    <div className="space-y-6">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) submit(() => addNoteAction(text), () => setText(''));
        }}
      >
        <Field label="New note" hint="Visible to every admin. Good for handover: what is open, what to watch.">
          <textarea required maxLength={500} rows={3} value={text} onChange={(e) => setText(e.target.value)} className={inputCls} placeholder="Watching reports on the Kerala jobs community. Spam wave started around 6pm." />
        </Field>
        <SubmitButton pending={pending} label="Add note" />
      </form>
      {notes.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No notes yet.</p>
      ) : (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id} className={`rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 ${n.done ? 'opacity-60' : ''}`}>
              <p className={`whitespace-pre-line text-sm ${n.done ? 'line-through' : ''}`}>{n.text}</p>
              <p className="mt-2 text-xs text-[var(--text-muted)]">@{n.author} · {new Date(n.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Dubai' })}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ActionButton label={n.done ? 'Reopen' : 'Mark done'} run={toggleNoteAction.bind(null, n.id)} />
                <ActionButton label="Delete" confirm="Delete this note?" variant="danger" run={deleteNoteAction.bind(null, n.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
