'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import { toast } from 'sonner';
import { deleteViewAction, listViewsAction, saveViewAction, type SavedView } from '@/app/admin/actions';

// Saves the page you are on, filters included, so you can come back in one tap.
export default function SavedViews() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [views, setViews] = useState<SavedView[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const href = `${pathname}${params.toString() ? `?${params.toString()}` : ''}`;

  useEffect(() => {
    if (!open) return;
    listViewsAction().then(setViews).catch(() => undefined);
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    const res = await saveViewAction(name.trim(), href);
    setBusy(false);
    if (res.ok) { toast.success(res.message); setName(''); setViews(await listViewsAction()); } else toast.error(res.message);
  }

  async function remove(id: string) {
    const res = await deleteViewAction(id);
    if (res.ok) setViews((v) => v.filter((x) => x.id !== id)); else toast.error(res.message);
  }

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label="Saved views" className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)]">
        <Bookmark className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">Saved views</p>
          {views.length === 0 ? <p className="mb-3 text-sm text-[var(--text-muted)]">Nothing saved yet.</p> : (
            <ul className="mb-3 max-h-60 space-y-1 overflow-y-auto">
              {views.map((v) => (
                <li key={v.id} className="flex items-center gap-1">
                  <Link href={v.href} onClick={() => setOpen(false)} className="min-w-0 flex-1 truncate rounded-md px-2 py-2 text-sm hover:bg-[var(--surface-2)]">{v.name}</Link>
                  <button type="button" onClick={() => remove(v.id)} aria-label={`Remove ${v.name}`} className="p-2 text-[var(--text-muted)] hover:text-rose-300"><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2 border-t border-[var(--border)] pt-3">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Name this page" className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm" onKeyDown={(e) => { if (e.key === 'Enter') void save(); }} />
            <button type="button" onClick={() => void save()} disabled={busy || !name.trim()} className="rounded-lg bg-[var(--primary)] px-3 text-sm font-medium text-white disabled:opacity-50">Save</button>
          </div>
        </div>
      )}
    </div>
  );
}
