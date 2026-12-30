'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Ban, Check, CheckCircle2, FlaskConical, ShieldAlert, Sparkles, X } from 'lucide-react';

import { Pill, VerdictPill } from '@/components/ui/Pill';
import { useCountUp } from '@/hooks/useCountUp';
import { formatUsd, shortId } from '@/lib/format';
import type { SandboxScenarioResult } from '@/lib/types';

const TONE = {
  allow: { bar: 'url(#gauge-allow)', text: 'text-mint-200', glow: 'rgba(16,185,129,0.35)', bg: 'from-mint-500/15 to-cyan-500/5', border: 'border-mint-500/30' },
  veto: { bar: 'url(#gauge-veto)', text: 'text-rose-200', glow: 'rgba(244,63,94,0.4)', bg: 'from-rose-500/15 to-red-600/5', border: 'border-rose-500/30' },
  review: { bar: 'url(#gauge-review)', text: 'text-amber-200', glow: 'rgba(245,158,11,0.35)', bg: 'from-amber-500/15 to-orange-600/5', border: 'border-amber-500/30' },
} as const;

function Gauge({ score, verdict }: { score: number; verdict: 'allow' | 'veto' | 'review' }) {
  const reduce = useReducedMotion();
  const animated = useCountUp(score, 1.1);
  const arc = 'M 18 104 A 86 86 0 0 1 190 104';
  return (
    <div className="relative">
      <svg width="208" height="120" viewBox="0 0 208 120" aria-hidden>
        <defs>
          <linearGradient id="gauge-allow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#10B981" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="gauge-veto" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F43F5E" />
            <stop offset="1" stopColor="#DC2626" />
          </linearGradient>
          <linearGradient id="gauge-review" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F59E0B" />
            <stop offset="1" stopColor="#EA580C" />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" strokeLinecap="round" />
        <motion.path
          d={arc}
          fill="none"
          stroke={TONE[verdict].bar}
          strokeWidth="10"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: Math.max(0.005, score / 100) }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: `drop-shadow(0 0 10px ${TONE[verdict].glow})` }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className={`font-display text-4xl font-bold tabular-nums tracking-[-0.025em] ${TONE[verdict].text}`}>{Math.round(animated)}</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-fog-500">risk score / 100</p>
      </div>
    </div>
  );
}

/** Animated verdict card: sweeping risk-score gauge, triggered rules, Vibed sandbox transaction. */
export function FirewallVerdictCard({ result }: { result: SandboxScenarioResult }) {
  const { verdict, risk_score, reasons, checks, llm_enriched } = result.firewall;
  const txn = result.transaction;
  const tone = TONE[verdict];
  const approved = txn.outcome === 'approved';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-5 sm:p-6 ${tone.border} ${tone.bg}`}
      style={{ boxShadow: `0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06), 0 0 50px ${tone.glow}` }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-fog-400">Firewall verdict</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <VerdictPill verdict={verdict} />
            <span className="font-mono text-xs text-fog-400">{result.scenario.replace('_', ' ')}</span>
          </div>
        </div>
        <Gauge score={risk_score} verdict={verdict} />
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-fog-400">Triggered rules</p>
          <ul className="space-y-2">
            {reasons.map((reason, i) => (
              <motion.li
                key={reason}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.12 }}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-fog-100"
              >
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${verdict === 'allow' ? 'bg-mint-500/15 text-mint-400' : 'bg-rose-500/15 text-rose-400'}`}>
                  {verdict === 'allow' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                </span>
                <span>{reason}</span>
              </motion.li>
            ))}
            {reasons.length === 0 ? <li className="text-sm text-fog-300">No rule objected \u2014 clean request.</li> : null}
          </ul>
          {llm_enriched ? (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-violet-300">
              <Sparkles className="h-3 w-3" /> LLM risk review added context (escalation only).
            </p>
          ) : null}
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-fog-400">Checks</p>
          <ul className="space-y-1.5">
            {checks.map((check) => (
              <li key={check.id} className={`flex items-center gap-2 text-xs ${check.triggered ? 'text-fog-100' : 'text-fog-500'}`}>
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${check.triggered ? 'bg-rose-500/20 text-rose-300' : 'bg-mint-500/15 text-mint-400'}`}>
                  {check.triggered ? <X className="h-2.5 w-2.5" /> : <Check className="h-2.5 w-2.5" />}
                </span>
                <span className="truncate">{check.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* What Vibed's sandbox actually did with the charge. */}
      <div className="glass-panel mt-5 rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fog-400">Vibed sandbox</p>
          <Pill variant={approved ? 'mint' : 'rose'} pulse={!approved}>
            {approved ? 'APPROVED' : 'DECLINED'}
          </Pill>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 font-mono text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div className="min-w-0">
            <dt className="text-fog-500">Merchant</dt>
            <dd className="truncate text-fog-100">{txn.transaction?.description ?? '\u2014'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fog-500">Amount</dt>
            <dd className="text-fog-100">{formatUsd(Math.abs(txn.transaction?.amount_usd ?? 0), { precise: true })}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fog-500">Status</dt>
            <dd className={`flex items-center gap-1.5 ${approved ? 'text-mint-200' : 'text-rose-200'}`}>
              {approved ? <CheckCircle2 className="h-3 w-3" /> : <Ban className="h-3 w-3" />}
              {txn.transaction?.status ?? txn.outcome}
            </dd>
          </div>
          {txn.transaction?.decline_reason ? (
            <div className="min-w-0">
              <dt className="text-fog-500">Reason</dt>
              <dd className="truncate text-fog-100">{txn.transaction.decline_reason}</dd>
            </div>
          ) : null}
          {txn.balance_usd != null ? (
            <div className="min-w-0">
              <dt className="text-fog-500">Balance after</dt>
              <dd className="text-fog-100">{formatUsd(txn.balance_usd, { precise: true })}</dd>
            </div>
          ) : null}
          <div className="min-w-0">
            <dt className="text-fog-500">Request</dt>
            <dd className="text-fog-100">{shortId(result.request_id, 8)}</dd>
          </div>
        </dl>
      </div>

      <AnimatePresence>
        {verdict === 'veto' ? (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-100"
          >
            <ShieldAlert className="h-4 w-4" /> Vetoed by deterministic rules \u2014 Vibed declined the sandbox charge. Nothing left the virtual card.
          </motion.p>
        ) : (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-center gap-2 rounded-xl border border-mint-500/30 bg-mint-500/10 px-3 py-2 text-xs text-mint-100"
          >
            <FlaskConical className="h-4 w-4" /> Cleared every rule \u2014 Vibed approved the sandbox charge and it landed on the virtual card.
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
