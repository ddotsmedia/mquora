'use client';

import { useEffect, useState } from 'react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const VISITS = 'askvyo:visits';
const DISMISSED = 'askvyo:install-dismissed';

// Offers "Add to home screen" on the second visit onwards, on browsers that support it. Dismissed once, never shown again.
export function InstallPrompt() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    let visits = 0;
    try {
      if (localStorage.getItem(DISMISSED)) return;
      visits = Number(localStorage.getItem(VISITS) || 0) + 1;
      localStorage.setItem(VISITS, String(visits));
    } catch {
      return;
    }
    if (visits < 2) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!evt) return null;

  const close = () => {
    try { localStorage.setItem(DISMISSED, '1'); } catch { /* ignore */ }
    setEvt(null);
  };

  return (
    <div data-no-print className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-lg md:bottom-4">
      <p className="flex-1 text-sm text-[var(--text)]">Add askvyo to your home screen to open it like an app.</p>
      <button
        className="rounded-full bg-[var(--primary)] px-4 py-1.5 text-sm font-medium text-white"
        onClick={async () => {
          await evt.prompt();
          await evt.userChoice.catch(() => undefined);
          close();
        }}
      >
        Add
      </button>
      <button className="text-sm text-[var(--text-muted)]" onClick={close} aria-label="Not now">Not now</button>
    </div>
  );
}
