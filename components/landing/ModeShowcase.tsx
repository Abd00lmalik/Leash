'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Check, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

import { Reveal } from '@/components/ui/Glass';

type Showcased = 'sandbox' | 'live';

interface Feature {
  ok: boolean;
  text: string;
}

const MODES: Record<Showcased, { badge: string; tagline: string; features: Feature[] }> = {
  sandbox: {
    badge: 'Testnet',
    tagline: '$1,000 fake test balance · zero real money',
    features: [
      { ok: true, text: 'Fake $1,000 test balance on every endpoint' },
      { ok: true, text: 'Instant "Try to Trick the Agent" attack simulator' },
      { ok: true, text: 'Real firewall rules, fake cards and charges' },
      { ok: true, text: 'Safe for judges and testing' },
    ],
  },
  live: {
    badge: 'Mainnet',
    tagline: 'Real virtual cards · you fund them in USDC',
    features: [
      { ok: true, text: 'Real Apple Pay and Google Pay virtual cards' },
      { ok: true, text: 'Live USDC funding through hosted checkout' },
      { ok: true, text: 'Real 3-D Secure OTP codes and webhooks' },
      { ok: false, text: 'Sandbox simulations strictly locked off' },
    ],
  },
};

/**
 * Landing showcase of the dual Sandbox/Live network switcher (Testnet vs
 * Mainnet). Clicking modes animates the preview card's badge glow and the
 * feature list; purely presentational (the real toggle lives in the console).
 */
export function ModeShowcase() {
  const [mode, setMode] = useState<Showcased>('sandbox');
  const live = mode === 'live';

  return (
    <Reveal>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="glass-panel relative overflow-hidden rounded-[32px] p-6 sm:p-10">
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 transition-[background] duration-700 ${
              live
                ? 'bg-[radial-gradient(ellipse_60%_80%_at_85%_20%,rgba(245,158,11,0.12),transparent_65%)]'
                : 'bg-[radial-gradient(ellipse_60%_80%_at_85%_20%,rgba(16,185,129,0.12),transparent_65%)]'
            }`}
          />
          <div className="relative grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div>
              <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">Two networks, one firewall</p>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">
                Start in the sandbox. Flip to live when ready.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-fog-300">
                Leash runs like a wallet&rsquo;s testnet/mainnet switcher. Sandbox is the safe playground with fake funds; Live issues real
                USDC virtual cards funded by your own hosted checkout. Same deterministic firewall in both.
              </p>

              {/* Switcher */}
              <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-white/10 bg-obsidian-950/70 p-1">
                {(['sandbox', 'live'] as const).map((m) => {
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMode(m)}
                      className={`relative rounded-full px-5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
                        active ? 'text-obsidian-950' : 'text-fog-400 hover:text-fog-100'
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="landing-mode-indicator"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className={
                            m === 'live'
                              ? 'absolute inset-0 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 shadow-[0_0_18px_rgba(245,158,11,0.45)]'
                              : 'absolute inset-0 rounded-full bg-gradient-to-r from-mint-500 to-cyan-500 shadow-[0_0_18px_rgba(16,185,129,0.45)]'
                          }
                        />
                      ) : null}
                      <span className="relative inline-flex items-center gap-2">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            m === 'live'
                              ? 'bg-gradient-to-br from-amber-300 to-rose-400'
                              : 'bg-gradient-to-br from-mint-300 to-cyan-400'
                          }`}
                        />
                        {m === 'sandbox' ? 'Sandbox · Testnet' : 'Live · Mainnet'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Feature list */}
              <div className="mt-6">
                <AnimatePresence mode="wait">
                  <motion.ul
                    key={mode}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-2.5"
                  >
                    {MODES[mode].features.map((feature, i) => (
                      <motion.li
                        key={feature.text}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.08 + i * 0.06 }}
                        className="flex items-center gap-3 text-sm text-fog-200"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                            feature.ok
                              ? live
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-mint-500/15 text-mint-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {feature.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        </span>
                        {feature.text}
                      </motion.li>
                    ))}
                  </motion.ul>
                </AnimatePresence>
              </div>
            </div>

            {/* Preview virtual card with animated mode badge */}
            <div className="relative flex justify-center">
              <div
                aria-hidden
                className={`absolute inset-0 m-auto h-64 w-[78%] rounded-[32px] blur-3xl transition-opacity duration-700 ${
                  live ? 'bg-[radial-gradient(circle,rgba(245,158,11,0.22),transparent_65%)]' : 'bg-[radial-gradient(circle,rgba(16,185,129,0.22),transparent_65%)]'
                }`}
              />
              <div className="relative aspect-[1.586] w-full max-w-[400px]">
                <div className="card-face card-front h-full w-full">
                  <div className="card-sheen" />
                  <div className="card-guilloche" />
                  <div className="relative flex h-full w-full flex-col justify-between p-[6.5%]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <ShieldCheck className={`h-6 w-6 ${live ? 'text-amber-300' : 'text-mint-300'}`} />
                        <span className="font-display text-[clamp(12px,4.6cqw,17px)] font-semibold tracking-[-0.02em] text-fog-100">
                          Leash virtual card
                        </span>
                      </div>
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={mode}
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ duration: 0.25 }}
                          className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                            live
                              ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-obsidian-950 shadow-[0_0_16px_rgba(245,158,11,0.5)]'
                              : 'bg-gradient-to-r from-mint-500 to-cyan-500 text-obsidian-950 shadow-[0_0_16px_rgba(16,185,129,0.5)]'
                          }`}
                        >
                          {MODES[mode].badge}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="grid h-9 w-11 place-items-center rounded-md bg-gradient-to-br from-[#d6b35a] to-[#7a5a14] text-[8px] font-bold text-[#5a400a] ring-1 ring-white/20">
                        CHIP
                      </div>
                      <span className="font-mono text-3xl" aria-hidden>
                        ⁞
                      </span>
                    </div>
                    <div>
                      <p className="font-mono text-[clamp(12px,4.8cqw,18px)] font-medium tracking-[0.12em] text-fog-100">
                        •••• •••• •••• 1996
                      </p>
                      <div className="mt-[4%] flex items-end justify-between">
                        <div>
                          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-fog-500">
                            {live ? 'LIVE · REAL USDC' : 'ONLY OPENAI.COM'}
                          </p>
                          <p className="font-mono text-[10px] text-fog-400">12/29</p>
                        </div>
                        <p className="font-display text-lg font-semibold text-fog-100">
                          {live ? '$500.00' : '$25.00'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Reveal>
  );
}
