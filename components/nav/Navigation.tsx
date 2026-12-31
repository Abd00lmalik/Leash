'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Activity, CreditCard, FlaskConical, LogOut, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';

import { LeashLogo, LeashMark } from '@/components/LeashLogo';
import { ModeToggle } from '@/components/ui/ModeToggle';
import { GradientButton } from '@/components/ui/Button';
import type { AuthUserInfo } from '@/hooks/useAuth';
import { truncateAddress } from '@/hooks/useAuth';

export type SectionId = 'overview' | 'cards' | 'sandbox' | 'activity';

export const DASHBOARD_SECTIONS: { id: SectionId; label: string; icon: ReactNode }[] = [
  { id: 'cards', label: 'Cards', icon: <CreditCard className="h-[18px] w-[18px]" /> },
  { id: 'sandbox', label: 'Sandbox', icon: <FlaskConical className="h-[18px] w-[18px]" /> },
  { id: 'activity', label: 'Activity', icon: <Activity className="h-[18px] w-[18px]" /> },
];

export const DESKTOP_LINKS: { id: SectionId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'cards', label: 'Cards' },
  { id: 'sandbox', label: 'Try to Trick' },
  { id: 'activity', label: 'Activity' },
];

export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

/** Scroll-spy over the dashboard sections for the mobile tab indicator. */
export function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState(ids[0] ?? '');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.intersectionRatio);
          else visible.delete(entry.target.id);
        }
        let best: string | null = null;
        let bestRatio = 0;
        for (const id of ids) {
          const ratio = visible.get(id) ?? 0;
          if (ratio > bestRatio) {
            best = id;
            bestRatio = ratio;
          }
        }
        if (best) setActive(best);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.15, 0.4, 0.75] },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids.join('|')]);
  return active;
}

export function UserChip({ user, onLogout }: { user: AuthUserInfo | null; onLogout: () => void }) {
  const label = user?.email ?? (user?.walletAddress ? truncateAddress(user.walletAddress) : null);
  const initial = (user?.email?.[0] ?? user?.walletAddress?.slice(2, 4) ?? 'L').toUpperCase();
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-mint-500 to-cyan-500 font-display text-xs font-bold text-obsidian-950">
          {initial}
        </span>
        <span className="max-w-[180px] truncate font-mono text-xs text-fog-300">{label ?? 'Signed in'}</span>
      </div>
      <button
        type="button"
        onClick={onLogout}
        aria-label="Log out"
        title="Log out"
        className="rounded-xl border border-white/10 bg-white/[0.03] p-2 text-fog-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

interface NavProps {
  user: AuthUserInfo | null;
  onLogout: () => void;
  onCreateCard: () => void;
}

/** Desktop (md+): translucent glass top bar. */
export function DesktopNav({ user, onLogout, onCreateCard }: NavProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 hidden md:block">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-obsidian-950 via-obsidian-950/70 to-transparent" />
      <div className="mx-auto max-w-7xl px-6 pt-4">
        <nav className="glass-panel flex items-center justify-between rounded-2xl px-4 py-2.5">
          <Link href="/dashboard" className="flex items-center" aria-label="Leash dashboard">
            <LeashLogo size={26} withSandbox />
          </Link>
          <div className="flex items-center gap-1">
            {DESKTOP_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-fog-300 transition hover:bg-white/[0.06] hover:text-fog-100"
              >
                {link.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <ModeToggle />
            <UserChip user={user} onLogout={onLogout} />
            <GradientButton size="sm" icon={<Plus className="h-4 w-4" />} onClick={onCreateCard}>
              Get your card
            </GradientButton>
          </div>
        </nav>
      </div>
    </header>
  );
}

/** Mobile (<md): compact top header with logo + SANDBOX + user. */
export function MobileHeader({ user, onLogout }: Pick<NavProps, 'user' | 'onLogout'>) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 md:hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-obsidian-950 via-obsidian-950/70 to-transparent" />
      <div className="glass-panel mx-3 mt-3 flex items-center justify-between rounded-2xl px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <LeashLogo size={24} withSandbox />
        <div className="flex items-center gap-2">
          <ModeToggle />
          <UserChip user={user} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}

/** Mobile: fixed bottom tab bar, Cards, Sandbox, Activity + highlighted New Card. */
export function BottomNav({ active, onCreateCard }: { active: string; onCreateCard: () => void }) {
  const reduce = useReducedMotion();
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 md:hidden"
    >
      <div className="bottom-nav mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-around rounded-3xl px-2 py-2">
        {DASHBOARD_SECTIONS.map((section) => {
          const isActive = active === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => scrollToSection(section.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center gap-1 rounded-2xl px-4 py-1.5"
            >
              {isActive ? (
                <motion.span
                  layoutId={reduce ? undefined : 'bottom-nav-indicator'}
                  className="absolute inset-0 rounded-2xl bg-gradient-to-br from-mint-500/25 to-cyan-500/10 ring-1 ring-mint-500/30"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              ) : null}
              <span className={isActive ? 'text-mint-300' : 'text-fog-400'}>{section.icon}</span>
              <span className={`text-[10px] font-semibold ${isActive ? 'text-mint-200' : 'text-fog-400'}`}>{section.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onCreateCard}
          className="relative -mt-7 flex flex-col items-center gap-1 rounded-2xl px-3 py-1.5"
          aria-label="New virtual card"
        >
          <span className="absolute inset-0 -z-10 rounded-full bg-mint-500/30 blur-md" />
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-mint-500 to-cyan-500 text-obsidian-950 shadow-[0_0_24px_rgba(16,185,129,0.45)]">
            <Plus className="h-5 w-5" />
          </span>
          <span className="text-[10px] font-semibold text-mint-200">New Card</span>
        </button>
      </div>
    </nav>
  );
}

/** Logged-out navigation: logo + single gradient CTA. */
export function LandingNav({ onLaunch, label = 'Launch Firewall Console' }: { onLaunch: () => void; label?: string }) {
  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-obsidian-950 via-obsidian-950/70 to-transparent" />
      <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
        <nav className="glass-panel flex items-center justify-between rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
          <Link href="/" aria-label="Leash home" className="flex items-center">
            <LeashLogo size={26} withSandbox />
          </Link>
          <a href="#how-it-works" className="hidden text-sm font-medium text-fog-300 transition hover:text-fog-100 sm:block">
            How it works
          </a>
          <GradientButton size="sm" icon={<LeashMark size={14} />} onClick={onLaunch}>
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">Launch</span>
          </GradientButton>
        </nav>
      </div>
    </header>
  );
}
