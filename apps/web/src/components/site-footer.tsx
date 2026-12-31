import Link from 'next/link';
import { DOUBT_PAGES } from '@/lib/doubt-pages';

const LINKS = [
  ['About', '/about'],
  ['FAQ', '/faq'],
  ['Guidelines', '/guidelines'],
  ['Discover', '/discover'],
  ['Trending', '/trending'],
  ['Unanswered', '/unanswered'],
  ['New here?', '/new'],
  ['Search', '/search'],
  ['Doubts', '/doubts'],
  ['Topics', '/tags'],
  ['Communities', '/communities'],
  ['Leaderboard', '/leaderboard'],
  ['Privacy', '/privacy'],
  ['Terms', '/terms'],
] as const;

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={`mt-16 border-t border-[var(--border)] bg-[var(--surface)] ${className ?? ''}`}>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-[var(--text)]">askvyo</p>
          <p className="text-sm text-[var(--text-muted)]">മലയാളത്തിൽ ചോദിക്കാം, പഠിക്കാം, പങ്കുവെക്കാം.</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {LINKS.map(([label, href]) => (
            <Link key={href} href={href} className="text-[var(--text-secondary)] hover:text-[var(--primary)]">{label}</Link>
          ))}
        </nav>
      </div>
      {/* Crawlable links to every doubt hub: strong internal linking for the topic pages. */}
      <nav aria-label="Popular topics" className="mx-auto max-w-6xl px-4 pb-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">Popular topics</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {DOUBT_PAGES.map((d) => (
            <li key={d.slug}><Link href={`/doubts/${d.slug}`} className="text-[var(--text-secondary)] hover:text-[var(--primary)]">{d.english}</Link></li>
          ))}
        </ul>
      </nav>
      <p className="pb-4 text-center text-xs text-[var(--text-muted)]">© {new Date().getFullYear()} askvyo</p>
      <div>
        <div className="h-[3px] bg-gradient-to-r from-red-500 via-yellow-400 via-green-500 via-blue-500 via-indigo-500 to-pink-500" />
        <div className="bg-[#0f172a] py-3 text-center text-xs text-slate-500">
          Built and managed by{' '}
          <a
            href="https://ddotsmedia.com"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 bg-clip-text font-semibold text-transparent hover:underline"
          >
            Ddotsmedia Technologies LLC
          </a>
        </div>
      </div>
    </footer>
  );
}
