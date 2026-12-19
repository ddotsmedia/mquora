'use client';

import { useTheme } from 'next-themes';
import { useSession, signOut } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { NotificationBell } from './notification-bell';
import { LanguageToggle, useI18n } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X, Moon, Sun, Search, Plus } from 'lucide-react';
import { isStaffRole } from '@/lib/roles';

function NavLink({ href, children, active }: { href: string; children: React.ReactNode; active?: boolean }) {
  return (
    <Link
      href={href}
      className={`text-sm font-medium transition-all ${
        active
          ? 'text-[var(--primary)] border-b-2 border-[var(--primary)]'
          : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
      }`}
    >
      {children}
    </Link>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <button
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      className="w-10 h-10 rounded-full bg-[var(--surface-2)] hover:bg-[var(--border)] flex items-center justify-center transition-colors"
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const isStaff = isStaffRole(session?.user?.role);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();

  // The menu stays mounted across route changes, so close it whenever the page changes.
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const navItems = [
    { href: '/', label: t('nav.home') },
    ...(session ? [
      { href: '/following', label: t('nav.following') },
      { href: '/answer', label: t('nav.answers') },
    ] : []),
    { href: '/communities', label: t('nav.communities') },
    { href: '/discover', label: t('nav.discover') },
    { href: '/tags', label: t('nav.topics') },
    { href: '/leaderboard', label: t('nav.leaderboard') },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-6">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--primary)] flex items-center justify-center">
            <span className="text-white font-bold text-sm font-malayalam">മ്</span>
          </div>
          <span className="font-bold text-lg text-[var(--primary)]">askvyo</span>
        </Link>

        {/* Search bar */}
        <div className="flex-1 min-w-[11rem] max-w-md hidden sm:block">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
            <form action="/search" role="search">
              <input
                type="search"
                name="q"
                placeholder={t('nav.search')}
                aria-label={t('nav.search')}
                className="w-full pl-9 pr-4 py-2 text-sm bg-[var(--surface-2)] border border-[var(--border)] rounded-full outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
              />
            </form>
          </div>
        </div>

        {/* Nav links */}
        <div className="hidden xl:flex items-center gap-4 shrink-0 whitespace-nowrap">
          {navItems.map((item) => (
            <NavLink key={item.href} href={item.href} active={pathname === item.href}>
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 ml-auto">
          <NotificationBell />
          <LanguageToggle className="hidden xl:flex" />
          <ThemeToggle />
          <Link
            href="/create/article"
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 border border-[var(--border)] text-[var(--text-secondary)] hover:text-amber-600 hover:border-amber-500 text-sm rounded-full transition-all"
            title={t('nav.write')}
            aria-label={t('nav.write')}
          >
            ✍️
          </Link>
          <Link
            href="/ask"
            className="hidden sm:flex items-center gap-1.5 px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-light)] text-[#17231C] font-semibold text-sm rounded-full transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {t('nav.ask')}
          </Link>

          {session ? (
            <div className="hidden xl:flex items-center gap-3">
              {isStaff && (
                <Link href="/admin/dashboard" className="text-sm font-medium text-[var(--primary)] hover:underline">
                  {t('nav.admin')}
                </Link>
              )}
              <Link href="/drafts" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors">
                {t('nav.drafts')}
              </Link>
              <Link href="/bookmarks" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors">
                {t('nav.saved')}
              </Link>
              <Link href="/settings" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors">
                {t('nav.settings')}
              </Link>
              <Link
                href="/me"
                className="text-sm text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors"
              >
                {session.user?.name}
              </Link>
              <button
                onClick={() => signOut()}
                className="text-sm text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors"
              >
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <div className="hidden xl:flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors"
              >
                {t('nav.login')}
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 text-sm bg-[var(--primary)] hover:bg-[var(--primary-light)] text-white font-semibold rounded-full transition-all"
              >
                {t('nav.signup')}
              </Link>
            </div>
          )}

          {/* Mobile search icon */}
          <Link href="/search" className="sm:hidden p-2.5 rounded-full hover:bg-[var(--surface-2)] transition-colors" aria-label="Search">
            <Search size={20} />
          </Link>

          {/* Mobile menu */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="xl:hidden p-2.5 rounded-full hover:bg-[var(--surface-2)] transition-colors"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div
          className="xl:hidden border-t border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
          onClick={() => setMobileOpen(false)}
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`block px-3 py-3 text-sm font-medium rounded-lg transition-colors ${
                pathname === item.href
                  ? 'text-[var(--primary)] bg-[var(--surface-2)]'
                  : 'text-[var(--text)] hover:bg-[var(--surface-2)]'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/ask"
            className="block w-full px-3 py-3 text-sm font-semibold text-[#17231C] bg-[var(--accent)] hover:bg-[var(--accent-light)] rounded-lg transition-colors text-center"
          >
            {t('nav.ask')}
          </Link>
          {session ? (
            <>
              {isStaff && (
                <Link
                  href="/admin/dashboard"
                  className="block px-3 py-2 text-sm font-medium text-[var(--primary)] hover:bg-[var(--surface-2)] rounded-lg transition-colors"
                >
                  {t('nav.admin')}
                </Link>
              )}
              <Link href="/notifications" className="block px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors">
                {t('nav.notifications')}
              </Link>
              <Link href="/drafts" className="block px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors">
                {t('nav.drafts')}
              </Link>
              <Link href="/bookmarks" className="block px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors">
                {t('nav.saved')}
              </Link>
              <Link
                href="/me"
                className="block px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors"
              >
                {t('nav.profile')}
              </Link>
              <Link href="/settings" className="block px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors">
                {t('nav.settings')}
              </Link>
              <LanguageToggle className="px-3 py-2" />
              <button
                onClick={() => signOut()}
                className="w-full text-left px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors"
              >
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <>
              <LanguageToggle className="px-3 py-2" />
              <Link
                href="/login"
                className="block px-3 py-3 text-sm text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors"
              >
                {t('nav.login')}
              </Link>
              <Link
                href="/register"
                className="block px-3 py-3 text-sm font-semibold text-white bg-[var(--primary)] rounded-lg transition-colors text-center"
              >
                {t('nav.signup')}
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
