'use client';

import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { ActionResult } from '@/app/admin/actions';

export type BulkOption = { value: string; label: string; danger?: boolean; confirm?: string; needsReason?: boolean; days?: boolean };

type Props = {
  options: BulkOption[];
  // Receives the chosen action, the ticked ids and the optional ban length and reason.
  run: (action: string, ids: string[], extra: { days: number; reason: string }) => Promise<ActionResult>;
  children: React.ReactNode;
};

// Wraps a list whose rows contain <input type="checkbox" name="ids" value={id} />.
// Shows "select all" and a bar to apply one action to everything ticked.
export default function BulkForm({ options, run, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const [action, setAction] = useState(options[0]?.value ?? '');
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState('');
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();
  const current = options.find((o) => o.value === action);

  const boxes = () => Array.from(ref.current?.querySelectorAll<HTMLInputElement>('input[name="ids"]') ?? []);
  const selected = () => boxes().filter((b) => b.checked).map((b) => b.value);
  const sync = () => setCount(selected().length);

  function apply() {
    const ids = selected();
    if (!ids.length) return;
    setAsking(false);
    startTransition(async () => {
      const res = await run(action, ids, { days, reason });
      if (res.ok) {
        toast.success(res.message);
        boxes().forEach((b) => (b.checked = false));
        setCount(0);
        setReason('');
      } else toast.error(res.message);
    });
  }

  const field = 'rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-sm text-[var(--text)]';

  return (
    <div ref={ref} onChange={sync}>
      <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3 py-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={count > 0 && count === boxes().length}
            onChange={(e) => {
              boxes().forEach((b) => (b.checked = e.target.checked));
              sync();
            }}
          />
          <span>Select all</span>
        </label>
        <span className="text-[var(--text-muted)]">{count} selected</span>
        <select value={action} onChange={(e) => { setAction(e.target.value); setAsking(false); }} className={field}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {current?.days && (
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={field}>
            <option value={1}>1 day</option>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={0}>Permanent</option>
          </select>
        )}
        {current?.needsReason && (
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Reason (optional)" className={`${field} min-w-0 flex-1`} />
        )}
        {asking && current?.confirm ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{current.confirm.replace('{n}', String(count))}</span>
            <button type="button" onClick={apply} className="rounded-md bg-red-600/90 px-2.5 py-1 font-medium text-white hover:bg-red-600">Yes, apply</button>
            <button type="button" onClick={() => setAsking(false)} className="rounded-md border border-[var(--border)] px-2.5 py-1 hover:bg-[var(--surface)]">Cancel</button>
          </span>
        ) : (
          <button
            type="button"
            disabled={pending || count === 0}
            onClick={() => (current?.confirm ? setAsking(true) : apply())}
            className={`rounded-lg px-3 py-1.5 font-medium text-white disabled:opacity-50 ${current?.danger ? 'bg-red-600/90 hover:bg-red-600' : 'bg-[var(--primary)] hover:brightness-110'}`}
          >
            {pending ? 'Working…' : 'Apply'}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}
