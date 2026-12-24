'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';

// Share a member's profile on WhatsApp (also works for a status) or copy the link, so contributors can bring their own followers.
export function ProfileShare({ name, path }: { name: string; path: string }) {
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    const url = `${window.location.origin}${path}`;
    const text = `${name} — askvyo-യിൽ എന്റെ ഉത്തരങ്ങൾ വായിക്കൂ, ചോദ്യങ്ങൾ ചോദിക്കൂ 👇\n${url}`;
    try {
      if (navigator.share) await navigator.share({ title: `${name} on askvyo`, text, url });
      else {
        await navigator.clipboard.writeText(text);
        toast.success('Profile link copied');
      }
    } catch {
      /* cancelled */
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={share}
      className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-4 py-1.5 text-sm hover:bg-[var(--surface-2)]"
    >
      <Share2 className="h-3.5 w-3.5" />
      Share
    </button>
  );
}
