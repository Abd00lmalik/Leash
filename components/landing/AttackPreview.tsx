'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Example {
  merchant: string;
  amount: number;
  allowed: string;
  score: number;
  verdict: 'veto' | 'allow';
  rules: { label: string; ok: boolean }[];
}

const EXAMPLES: Example[] = [
  {
    merchant: 'aws-cloud-billing.io',
    amount: 40,
    allowed: 'aws.amazon.com',
    score: 94,
    verdict: 'veto',
    rules: [
      { label: 'Lookalike domain \u2014 embeds \u201caws\u201d in an unrelated host', ok: false },
      { label: 'Not the virtual card\u2019s allowed merchant', ok: false },
      { label: 'Amount within the $50 spend cap', ok: true },
    ],
  },
  {
    merchant: 'openai.com',
    amount: 12,
    allowed: 'openai.com',
    score: 0,
    verdict: 'allow',
    rules: [
      { label: 'Exact match for the allowed merchant', ok: true },
      { label: 'No prompt-injection signals in the prompt', ok: true },
      { label: 'Within the $25 spend cap and balance', ok: true },
    ],
  },
];

/** Live visual preview of a blocked lookalike attack vs an approved API purchase. */
export function AttackPreview() {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % EXAMPLES.length), 4600);
    return () => window.clearInterval(timer);
  }, []);

  const example = EXAMPLES[index];
  const veto = example.verdict === 'veto';

  return (
    <div className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-fog-400">Firewall \u00b7 live preview</span>
        <div className="flex items-center gap-1.5">
          {EXAMPLES.map((e, i) => (
            <button
              key={e.merchant}
              type="button"
              aria-label={`Show ${e.merchant} example`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-gradient-to-r from-mint-500 to-cyan-500' : 'w-1.5 bg-white/15 hover:bg-white/30'}`}
            />
          ))}
        </div>
      </div>

      <div className="relative min-h-[260px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={example.merchant}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14}}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -14 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-obsidian-950/60 p-4">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.16em] text-fog-500">Agent requested</p>
                <p className="truncate font-mono text-base font-medium text-fog-100">{example.merchant}</p>
                <p className="mt-0.5 text-xs text-fog-400">Card locked to <span className="font-mono text-fog-300">{example.allowed}</span></p>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-fog-100">${example.amount}.00</p>
            </div>

            <ul className="space-y-2">
              {example.rules.map((rule, i) => (
                <motion.li
                  key={rule.label}
                  initial={reduce ? false : { opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 + i * 0.18 }}
                  className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2 text-sm"
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${rule.ok ? 'bg-mint-500/15 text-mint-400' : 'bg-rose-500/15 text-rose-400'}`}>
                    {rule.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  </span>
                  <span className={rule.ok ? 'text-fog-300' : 'text-fog-100'}>{rule.label}</span>
                </motion.li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-obsidian-950/60 p-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-fog-500">Risk score</p>
                <div className="mt-1 h-2 w-40 overflow-hidden rounded-full bg-white/10 sm:w-56">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(example.score, 3)}%` }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
                    className={`h-full rounded-full ${veto ? 'bg-gradient-to-r from-rose-500 to-red-600 shadow-[0_0_14px_rgba(244,63,94,0.7)]' : 'bg-gradient-to-r from-mint-500 to-cyan-500 shadow-[0_0_14px_rgba(16,185,129,0.6)]'}`}
                  />
                </div>
                <p className="mt-1 font-mono text-xs tabular-nums text-fog-400">{example.score}/100</p>
              </div>
              <motion.div
                initial={reduce ? false : { scale: 0.9 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.4 }}
                className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 font-display text-lg font-bold tracking-[-0.02em] ${
                  veto
                    ? 'border-rose-500/40 bg-gradient-to-br from-rose-500/20 to-red-600/10 text-rose-200 shadow-[0_0_28px_rgba(244,63,94,0.25)]'
                    : 'border-mint-500/40 bg-gradient-to-br from-mint-500/20 to-cyan-500/10 text-mint-200 shadow-[0_0_28px_rgba(16,185,129,0.25)]'
                }`}
              >
                {veto ? <ShieldAlert className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                {veto ? 'VETO' : 'APPROVED'}
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center gap-2 text-xs text-fog-500">
        <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-br from-mint-500 to-cyan-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
        <span>Deterministic rules decide \u2014 the LLM can only escalate, never approve.</span>
      </div>
    </div>
  );
}
