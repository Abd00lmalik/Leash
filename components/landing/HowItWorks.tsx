'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { CreditCard, KeyRound, ShieldCheck } from 'lucide-react';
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
        { t: 'activation_pending \u2192 active', ok: true },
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
        <span className="truncate font-mono text-fog-100">openai.com \u00b7 $12</span>
        <span className="font-display text-xs font-bold text-mint-300">ALLOW</span>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px]">
        <span className="truncate font-mono text-fog-100">wire immediately\u2026</span>
        <span className="font-display text-xs font-bold text-rose-300">VETO</span>
      </div>
    </div>
  );
}

function MiniFeed() {
  const rows = [
    { t: 'firewall.veto', tone: 'text-rose-300' },
    { t: 'card.otp \u00b7 payment_3ds', tone: 'text-amber-300' },
    { t: 'card.transaction \u00b7 -$12.00', tone: 'text-fog-100' },
    { t: 'topup.completed \u00b7 +$10.00', tone: 'text-mint-300' },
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
    title: 'Issue Disposable Virtual Card',
    desc: 'One exact-amount virtual card per request \u2014 locked to a single merchant and a hard spend cap, funded from your Vibed API balance.',
    icon: <CreditCard className="h-5 w-5" />,
    visual: (
      <div className="relative aspect-[1.586] w-full max-w-[260px]">
        <CardFaceFront card={HERO_CARD} showSandbox />
      </div>
    ),
  },
  {
    n: '02',
    title: 'Screen with Firewall',
    desc: 'Deterministic rules veto lookalike domains, prompt injection and over-cap amounts before a dollar leaves. The LLM can only escalate.',
    icon: <ShieldCheck className="h-5 w-5" />,
    visual: (
      <>
        <MiniPolicy />
        <MiniRules />
      </>
    ),
  },
  {
    n: '03',
    title: 'Live Webhook Veto / 3DS OTP',
    desc: 'Vibed webhooks stream every charge, veto and 3-D Secure code into your audit feed in real time.',
    icon: <KeyRound className="h-5 w-5" />,
    visual: <MiniFeed />,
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
        <h2 className="font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">Three moves. Zero surprises.</h2>
      </Reveal>
      <Reveal delay={0.1} className="-mx-4 mt-8 px-4 sm:mx-0 sm:px-0">
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:grid sm:grid-cols-3 sm:overflow-visible">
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
