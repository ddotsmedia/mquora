'use client';

import { useState } from 'react';
import { Field, SubmitButton, inputCls, useSubmit } from './forms';
import { awardBadgeAction, createBadgeAction, revokeBadgeAction } from '@/app/admin/actions';

export function NewBadgeForm() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const { pending, submit } = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => createBadgeAction(name, description), () => {
          setName('');
          setDescription('');
        });
      }}
    >
      <Field label="Badge name">
        <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Community helper" />
      </Field>
      <Field label="What it is for (optional)">
        <input maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Field>
      <SubmitButton pending={pending} label="Create badge" />
    </form>
  );
}

// One row of controls per badge: give it to, or take it from, a member by username.
export function BadgeRowActions({ badgeId }: { badgeId: string }) {
  const [username, setUsername] = useState('');
  const { pending, submit } = useSubmit();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        maxLength={60}
        placeholder="@username"
        className="w-40 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-sm text-[var(--text)]"
      />
      <button
        type="button"
        disabled={pending || !username.trim()}
        onClick={() => submit(() => awardBadgeAction(badgeId, username), () => setUsername(''))}
        className="rounded-lg bg-[var(--primary)] px-3 py-1.5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
      >
        Award
      </button>
      <button
        type="button"
        disabled={pending || !username.trim()}
        onClick={() => submit(() => revokeBadgeAction(badgeId, username), () => setUsername(''))}
        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50"
      >
        Remove
      </button>
    </div>
  );
}
