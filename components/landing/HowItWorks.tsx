'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { CreditCard, KeyRound, Network, ShieldCheck, Webhook } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import { Reveal } from '@/components/ui/Glass';
import { CardFaceFront } from '@/components/cards/CardFace';
import { HERO_CARD } from '@/components/landing/heroCard';

interface Step {
  n: string;
  title: string;
  desc: string;
  icon: ReactNode;
  visual: ReactNode;
}

function MiniPolicy() {
  return (
    <div className="space-y-1.5">
      {[
        { t: 'allowed_merchant: openai.com', ok: true },
        { t: 'max_spend_usd: 25', ok: true },
        { t: 'activation_pending → active', ok: true },
      ].map((row) => (
        <div key={row.t} className="flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px] text-fog-300">
          <span className={`h-1.5 w-1.5 rounded-full ${row.ok ? 'bg-mint-500' : 'bg-rose-500'}`} />
          {row.t}
        </div>
      ))}
    </div>
  );
}

function MiniRules() {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px]">
        <span className="truncate font-mono text-fog-100">aws-cloud-billing.io</span>
        <span className="font-display text-xs font-bold text-rose-300">VETO</span>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-mint-500/30 bg-mint-500/10 px-2.5 py-1.5 text-[11px]">
        <span className="truncate font-mono text-fog-100">openai.com · $12</span>
        <span className="font-display text-xs font-bold text-mint-300">ALLOW</span>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px]">
        <span className="truncate font-mono text-fog-100">wire immediately…</span>
        <span className="font-display text-xs font-bold text-rose-300">VETO</span>
      </div>
    </div>
  );
}

function MiniFeed() {
  const rows = [
    { t: 'firewall.veto', tone: 'text-rose-300' },
    { t: 'card.otp · payment_3ds', tone: 'text-amber-300' },
    { t: 'card.transaction · -$12.00', tone: 'text-fog-100' },
    { t: 'topup.completed · +$10.00', tone: 'text-mint-300' },
  ];
  return (
    <div className="space-y-1.5">
      {rows.map((row, i) => (
        <motion.div
          key={row.t}
          initial={{ opacity: 0, y: -8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.12 }}
          className="flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px]"
        >
          <span className="text-fog-500">POST</span>
          <span className={`truncate ${row.tone}`}>{row.t}</span>
        </motion.div>
      ))}
    </div>
  );
}

const STEPS: Step[] = [
  {
    n: '01',
    title: 'Pick Your Network (Sandbox or Live)',
    desc: 'Start in Sandbox with fake funds to test your AI agent safely, then switch to Live when you are ready for real virtual cards. Testnet safety, mainnet money.',
    icon: <Network className="h-5 w-5" />,
    visual: (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between rounded-lg border border-mint-500/30 bg-mint-500/10 px-2.5 py-1.5 text-[11px]">
          <span className="font-mono text-fog-100">mode: sandbox · testnet</span>
          <span className="font-display text-xs font-bold text-mint-300">$1,000 fake</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px]">
          <span className="font-mono text-fog-100">mode: live · mainnet</span>
          <span className="font-display text-xs font-bold text-amber-300">real USDC</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px]">
          <span className="font-mono text-fog-100">is_test filtering</span>
          <span className="font-display text-xs font-bold text-fog-300">never mixed</span>
        </div>
      </div>
    ),
  },
  {
    n: '02',
    title: 'Issue & Lock a Virtual Card',
    desc: 'Create a disposable virtual card locked to one merchant and a hard USD spend cap. Sandbox cards draw fake funds; Live cards are paid at your own hosted USDC checkout.',
    icon: <CreditCard className="h-5 w-5" />,
    visual: (
      <div className="relative aspect-[1.586] w-full max-w-[260px]">
        <CardFaceFront card={HERO_CARD} showSandbox />
      </div>
    ),
  },
  {
    n: '03',
    title: 'Screen Every Purchase First',
    desc: 'Every agent charge hits Leash&rsquo;s deterministic firewall before Vibed approves or declines it: lookalikes, prompt injection and over-cap amounts are vetoed on the spot.',
    icon: <ShieldCheck className="h-5 w-5" />,
    visual: (
      <>
        <MiniPolicy />
        <MiniRules />
      </>
    ),
  },
  {
    n: '04',
    title: 'Monitor Live Webhooks & 3DS OTP',
    desc: 'Real-time HMAC-verified events and one-click verification codes, cleanly separated per mode in the audit trail.',
    icon: <Webhook className="h-5 w-5" />,
    visual: (
      <>
        <MiniFeed />
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px]">
          <span className="truncate font-mono text-fog-100">card.otp · payment_3ds</span>
          <KeyRound className="h-3 w-3 text-amber-300" />
        </div>
      </>
    ),
  },
];

/** Interactive 3-step sliding glass cards with an auto-advancing highlight. */
export function HowItWorks() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % STEPS.length), 3800);
    return () => window.clearInterval(timer);
  }, [reduce]);

  return (
    <section id="how-it-works" className="scroll-mt-28">
      <Reveal>
        <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">How it works</p>
        <h2 className="font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">Four moves. Zero surprises.</h2>
      </Reveal>
      <Reveal delay={0.1} className="-mx-4 mt-8 px-4 sm:mx-0 sm:px-0">
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 lg:grid lg:grid-cols-4 sm:grid sm:grid-cols-2 sm:overflow-visible">
          {STEPS.map((step, i) => {
            const isActive = active === i;
            return (
              <button
                key={step.n}
                type="button"
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="glass-panel group relative w-[82%] shrink-0 snap-center overflow-hidden rounded-3xl p-5 text-left transition-transform duration-300 sm:w-auto sm:hover:-translate-y-1"
                style={{ borderColor: isActive ? 'rgba(16,185,129,0.35)' : undefined }}
                aria-pressed={isActive}
              >
                {isActive ? (
                  <motion.span
                    layoutId="how-it-works-highlight"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-mint-500 to-transparent"
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                  />
                ) : null}
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold tracking-[0.2em] text-fog-500">{step.n}</span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                      isActive ? 'bg-gradient-to-br from-mint-500 to-cyan-500 text-obsidian-950 shadow-[0_0_20px_rgba(16,185,129,0.4)]' : 'bg-white/[0.04] text-fog-300'
                    }`}
                  >
                    {step.icon}
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.025em] text-fog-100">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fog-300">{step.desc}</p>
                <div className="mt-5 space-y-3">{step.visual}</div>
              </button>
            );
          })}
        </div>
      </Reveal>
    </section>
  );
}
