'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Coins, CreditCard, Plug, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import { GradientButton } from '@/components/ui/Button';
import type { EventCounts, VirtualCard } from '@/lib/types';

const DISMISS_KEY = 'leash.onboarding.dismissed';

interface Step {
  n: number;
  title: string;
  desc: string;
  icon: ReactNode;
}

const STEPS: Step[] = [
  {
    n: 1,
    title: 'Issue a disposable virtual card',
    desc: 'Locked to one merchant with a hard USD cap. Never your main treasury or a permanent card.',
    icon: <CreditCard className="h-4 w-4" />,
  },
  {
    n: 2,
    title: 'Top it up with the exact amount',
    desc: 'Load only what the agent needs. It switches on after the first top-up, and you can freeze it anytime.',
    icon: <Coins className="h-4 w-4" />,
  },
  {
    n: 3,
    title: 'Every purchase hits the firewall first',
    desc: 'The agent asks Leash before paying: lookalikes, prompt injection and over-cap charges get vetoed before money leaves.',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
];

/**
 * 3-step guided banner at the top of the Firewall Console. Steps light up
 * from live data (cards, balances, verdicts); the banner collapses to a slim
 * bar once every step is done, and the collapse choice is remembered
 * (localStorage holds only this UI preference, never card data).
 */
export function OnboardingBanner({
  cards,
  counts,
  onConnect,
}: {
  cards: VirtualCard[];
  counts: EventCounts | null;
  onConnect: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [manuallyToggled, setManuallyToggled] = useState(false);

  const step1 = cards.length > 0;
  const step2 = cards.some((c) => (Number(c.balance_usd) || 0) > 0);
  const step3 = !!counts && counts.vetoed + counts.allowed + counts.review > 0;
  const done = [step1, step2, step3];
  const allDone = done.every(Boolean);
  const doneCount = done.filter(Boolean).length;

  useEffect(() => {
    // Only auto-collapse the first time all steps complete; the user can
    // always re-open with the chevron and their choice then sticks.
    if (allDone && !manuallyToggled && window.localStorage.getItem(DISMISS_KEY) !== '1') {
      window.localStorage.setItem(DISMISS_KEY, '1');
    }
  }, [allDone, manuallyToggled]);

  useEffect(() => {
    if (window.localStorage.getItem(DISMISS_KEY) === '1') setCollapsed(true);
  }, []);

  function toggle() {
    setManuallyToggled(true);
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem(DISMISS_KEY, next ? '1' : '0');
  }

  return (
    <div className="glass-panel relative overflow-hidden rounded-3xl">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_120%_at_15%_0%,rgba(16,185,129,0.10),transparent_60%),radial-gradient(ellipse_50%_100%_at_85%_10%,rgba(6,182,212,0.08),transparent_60%)]"
      />
      <AnimatePresence initial={false}>
        {collapsed ? (
          <motion.button
            key="collapsed"
            type="button"
            onClick={toggle}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative flex w-full items-center justify-between gap-3 px-4 py-3 text-left sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-mint-500/25 to-cyan-500/10 text-mint-300 ring-1 ring-mint-500/30">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="truncate text-sm text-fog-300">
                {allDone ? (
                  <>
                    Onboarding complete: <span className="text-mint-300">agent is on a Leash</span>. Open for the 3-step recap.
                  </>
                ) : (
                  <>
                    Getting started: <span className="text-fog-100">{doneCount}/3 steps done</span>. Open the guide.
                  </>
                )}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 rotate-180 text-fog-400 transition-transform" />
          </motion.button>
        ) : (
          <motion.div
            key="open"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">Getting started</p>
                <h2 className="mt-0.5 font-display text-lg font-semibold tracking-[-0.025em] text-fog-100 sm:text-xl">
                  How your AI agent uses this virtual card
                </h2>
              </div>
              <button
                type="button"
                onClick={toggle}
                aria-label="Collapse onboarding"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-fog-400 transition hover:border-mint-500/40 hover:text-mint-200"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {STEPS.map((step, i) => {
                const isDone = done[i];
                return (
                  <li
                    key={step.n}
                    className={`relative rounded-2xl border p-3.5 transition ${
                      isDone
                        ? 'border-mint-500/40 bg-gradient-to-br from-mint-500/[0.12] to-cyan-500/[0.04] shadow-[0_0_24px_rgba(16,185,129,0.14)]'
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                          isDone
                            ? 'bg-gradient-to-br from-mint-500 to-cyan-500 text-obsidian-950 shadow-[0_0_12px_rgba(16,185,129,0.55)]'
                            : 'bg-white/10 text-fog-300 ring-1 ring-white/15'
                        }`}
                      >
                        {isDone ? <Check className="h-3.5 w-3.5" /> : step.n}
                      </span>
                      <span className="flex items-center gap-1.5 font-display text-sm font-semibold text-fog-100">
                        <span className={isDone ? 'text-mint-300' : 'text-fog-500'}>{step.icon}</span>
                        {step.title}
                      </span>
                    </span>
                    <p className="mt-2 text-xs leading-relaxed text-fog-300">{step.desc}</p>
                    {i < 2 ? (
                      <span aria-hidden className="absolute -right-1.5 top-1/2 hidden h-px w-3 bg-gradient-to-r from-white/20 to-transparent sm:block" />
                    ) : null}
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-fog-400">
                {allDone ? 'All steps done: your agent is on a Leash.' : `${doneCount}/3 complete. Each step lights up as you go.`}
              </p>
              <GradientButton size="sm" variant="glass" icon={<Plug className="h-4 w-4" />} onClick={onConnect}>
                Connect your agent
              </GradientButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
