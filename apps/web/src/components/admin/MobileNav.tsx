'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Clock, LayoutDashboard, Menu, Shield, Users, X } from 'lucide-react';
import { sections } from './AdminNav';

const QUICK = [
  { href: '/admin/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/moderation', label: 'Reports', icon: Shield },
  { href: '/admin/pending', label: 'Waiting', icon: Clock },
];

// Phone layout: a bottom bar for the four everyday pages and a full-screen sheet for the rest.
export default function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="md:hidden">
      {open && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-[var(--bg)] px-4 pb-28 pt-4" style={{ paddingTop: 'max(16px, env(safe-area-inset-top, 0px))' }}>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-lg font-semibold">All pages</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)]"><X className="h-5 w-5" /></button>
          </div>
          {sections.map((sec) => (
            <div key={sec.title} className="mb-5">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">{sec.title}</p>
              <div className="grid grid-cols-2 gap-2">
                {sec.items.map((it) => (
                  <Link key={it.href} href={it.href} className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-3 text-sm ${pathname.startsWith(it.href) ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
                    <it.icon className="h-4 w-4 shrink-0" /> <span className="truncate">{it.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--surface)]" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }} aria-label="Admin">
        {QUICK.map((q) => {
          const active = pathname.startsWith(q.href);
          return (
            <Link key={q.href} href={q.href} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>
              <q.icon className="h-5 w-5" />{q.label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen((o) => !o)} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${open ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>
          <Menu className="h-5 w-5" />More
        </button>
      </nav>
    </div>
  );
}
