'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Activity, FlaskConical, Gauge, LogOut, Plug, Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { LeashLogo, LeashMark } from '@/components/LeashLogo';
import { ModeToggle } from '@/components/ui/ModeToggle';
import { GradientButton } from '@/components/ui/Button';
import type { AuthUserInfo } from '@/hooks/useAuth';
import { truncateAddress } from '@/hooks/useAuth';

/** Console routes: every nav item is its own focused page. */
export const CONSOLE_ROUTES: { href: string; label: string; icon: ReactNode; short: string }[] = [
  { href: '/dashboard', label: 'Overview', short: 'Home', icon: <Gauge className="h-[18px] w-[18px]" /> },
  { href: '/sandbox', label: 'Try to Trick', short: 'Sandbox', icon: <FlaskConical className="h-[18px] w-[18px]" /> },
  { href: '/activity', label: 'Activity', short: 'Activity', icon: <Activity className="h-[18px] w-[18px]" /> },
];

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

/** Shared pill trigger for the Connect Agent drawer (nav level, all pages). */
export function ConnectTrigger({ onConnect, compact = false }: { onConnect: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onConnect}
      title="How an external AI agent uses Leash"
      className={`inline-flex items-center gap-1.5 rounded-full border border-mint-500/30 bg-gradient-to-r from-mint-500/15 to-cyan-500/10 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-mint-200 transition hover:border-mint-500/60 hover:shadow-[0_0_18px_rgba(16,185,129,0.25)] ${
        compact ? 'p-2' : 'px-3 py-2'
      }`}
    >
      <Plug className={compact ? 'h-3.5 w-3.5' : 'h-3.5 w-3.5'} />
      {compact ? null : <span className="hidden sm:inline">Connect agent</span>}
      {compact ? <span className="sm:hidden">Connect</span> : null}
    </button>
  );
}

interface NavProps {
  user: AuthUserInfo | null;
  onLogout: () => void;
  onCreateCard: () => void;
  onConnect: () => void;
}

/** Desktop (md+): translucent glass top bar with route links + mode + connect. */
export function DesktopNav({ user, onLogout, onCreateCard, onConnect }: NavProps) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  return (
    <header className="fixed inset-x-0 top-0 z-40 hidden md:block">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-obsidian-950 via-obsidian-950/70 to-transparent" />
      <div className="mx-auto max-w-7xl px-6 pt-4">
        <nav className="glass-panel flex items-center justify-between rounded-2xl px-4 py-2.5">
          <Link href="/dashboard" className="flex items-center" aria-label="Leash dashboard">
            <LeashLogo size={26} withSandbox />
          </Link>
          <div className="flex items-center gap-1">
            {CONSOLE_ROUTES.map((route) => {
              const isActive = pathname === route.href;
              return (
                <Link
                  key={route.href}
                  href={route.href}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative rounded-xl px-3.5 py-2 text-sm font-medium transition"
                >
                  {isActive ? (
                    <motion.span
                      layoutId={reduce ? undefined : 'desktop-nav-indicator'}
                      className="absolute inset-0 rounded-xl bg-gradient-to-br from-mint-500/20 to-cyan-500/10 ring-1 ring-mint-500/35 shadow-[0_0_18px_rgba(16,185,129,0.18)]"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  ) : null}
                  <span className={`relative ${isActive ? 'text-mint-100' : 'text-fog-300 hover:text-fog-100'}`}>{route.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <ConnectTrigger onConnect={onConnect} />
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

/** Mobile (<md): compact top header with logo + mode + connect + user. */
export function MobileHeader({ user, onLogout, onConnect }: Pick<NavProps, 'user' | 'onLogout' | 'onConnect'>) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 md:hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-obsidian-950 via-obsidian-950/70 to-transparent" />
      <div className="glass-panel mx-3 mt-3 flex items-center justify-between rounded-2xl px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <LeashLogo size={24} withSandbox />
        <div className="flex items-center gap-1.5">
          <ConnectTrigger onConnect={onConnect} compact />
          <ModeToggle />
          <UserChip user={user} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}

/** Mobile: fixed bottom route bar + gradient New Card button. */
export function BottomNav({ onCreateCard }: { onCreateCard: () => void }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div className="bottom-nav mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-around rounded-3xl px-2 py-2">
        {CONSOLE_ROUTES.map((route) => {
          const isActive = pathname === route.href;
          return (
            <Link
              key={route.href}
              href={route.href}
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
              <span className={`relative ${isActive ? 'text-mint-300' : 'text-fog-400'}`}>{route.icon}</span>
              <span className={`relative text-[10px] font-semibold ${isActive ? 'text-mint-200' : 'text-fog-400'}`}>{route.short}</span>
            </Link>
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
