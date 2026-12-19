'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { ActionResult } from '@/app/admin/actions';

type Props = {
  label: string;
  run: () => Promise<ActionResult>;
  confirm?: string;
  variant?: 'primary' | 'danger' | 'ghost';
  disabled?: boolean;
  className?: string;
};

const variants = {
  primary: 'bg-[var(--primary)] text-white hover:brightness-110',
  danger: 'bg-red-600/90 text-white hover:bg-red-600',
  ghost: 'border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)]',
};

// The confirmation is shown in the page, not in a browser popup: popups can be blocked or
// auto-dismissed (extensions, embedded browsers), which made buttons look like they did nothing.
export default function ActionButton({ label, run, confirm, variant = 'ghost', disabled, className = '' }: Props) {
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);

  function go() {
    setAsking(false);
    startTransition(async () => {
      const res = await run();
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  if (asking && confirm) {
    return (
      <span className={`inline-flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-sm ${className}`}>
        <span className="text-[var(--text)]">{confirm}</span>
        <button type="button" onClick={go} className="rounded-md bg-red-600/90 px-2.5 py-1 font-medium text-white hover:bg-red-600">
          Yes, {label.toLowerCase()}
        </button>
        <button type="button" onClick={() => setAsking(false)} className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[var(--text)] hover:bg-[var(--surface)]">
          Cancel
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={pending || disabled}
      onClick={() => (confirm ? setAsking(true) : go())}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {pending ? 'Working…' : label}
    </button>
  );
}
