'use client';

import { MessageCircle } from 'lucide-react';

// "Ask a friend on WhatsApp": opens WhatsApp with a Malayalam message asking one person to answer this question.
// Every send brings a real person who may know the answer to the site.
export function AskFriendWhatsApp({ title, path, highlight }: { title: string; path: string; highlight?: boolean }) {
  const go = () => {
    const url = `${window.location.origin}${path}`;
    const text = `ഈ ചോദ്യത്തിന് നിങ്ങൾക്ക് ഉത്തരം അറിയാമോ? 🙏\n\n❓ ${title}\n\naskvyo-യിൽ ഉത്തരം നൽകാമോ 👇\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };
  return (
    <button
      type="button"
      onClick={go}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
        highlight
          ? 'bg-[#25D366] text-white hover:bg-[#1ebe5b]'
          : 'border border-[#25D366]/40 text-[#128C4B] hover:bg-[#25D366]/10'
      }`}
    >
      <MessageCircle className="h-3.5 w-3.5" />
      {highlight ? 'No answers yet — ask a friend on WhatsApp' : 'Ask a friend on WhatsApp'}
    </button>
  );
}
