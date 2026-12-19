'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { setSettingAction } from '@/app/admin/actions';

export type SettingRow = {
  key: string;
  label: string;
  description: string;
  type: 'boolean' | 'number';
  value: boolean | number;
  default: boolean | number;
  min?: number;
  max?: number;
};

function Row({ s, canEdit }: { s: SettingRow; canEdit: boolean }) {
  const [value, setValue] = useState<boolean | number>(s.value);
  const [saved, setSaved] = useState<boolean | number>(s.value);
  const [pending, startTransition] = useTransition();

  function save(next: boolean | number) {
    startTransition(async () => {
      const res = await setSettingAction(s.key, next);
      if (res.ok) {
        toast.success(res.message);
        setSaved(next);
      } else {
        toast.error(res.message);
        setValue(saved);
      }
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{s.label}</p>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{s.description}</p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">Default: {typeof s.default === 'boolean' ? (s.default ? 'on' : 'off') : s.default}</p>
      </div>
      {s.type === 'boolean' ? (
        <button
          type="button"
          role="switch"
          aria-checked={value === true}
          disabled={!canEdit || pending}
          onClick={() => {
            const next = !(value === true);
            setValue(next);
            save(next);
          }}
          className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${value ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${value ? 'left-[22px]' : 'left-0.5'}`} />
          <span className="sr-only">{s.label}</span>
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={s.min}
            max={s.max}
            value={Number(value)}
            disabled={!canEdit || pending}
            onChange={(e) => setValue(Number(e.target.value))}
            className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-sm text-[var(--text)]"
          />
          <button
            type="button"
            disabled={!canEdit || pending || value === saved}
            onClick={() => save(Number(value))}
            className="rounded-lg bg-[var(--primary)] px-3 py-1.5 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
          >
            Save
          </button>
        </div>
      )}
    </li>
  );
}

export default function SettingsForm({ settings, canEdit }: { settings: SettingRow[]; canEdit: boolean }) {
  return (
    <ul className="divide-y divide-[var(--border)]">
      {settings.map((s) => (
        <Row key={s.key} s={s} canEdit={canEdit} />
      ))}
    </ul>
  );
}
