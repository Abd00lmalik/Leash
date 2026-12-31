'use client';

import { Coins, CreditCard, ShieldAlert, Webhook } from 'lucide-react';
import type { ReactNode } from 'react';

import { StaggerGroup, StaggerItem } from '@/components/ui/Glass';
import { useCountUp } from '@/hooks/useCountUp';
import { formatNumber, formatUsd } from '@/lib/format';
import type { EventCounts, VirtualCard } from '@/lib/types';

function CountUpNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const animated = useCountUp(value);
  return <>{format(animated)}</>;
}

export function KpiTile({ icon, label, value, sub, tone = 'mint', format = formatNumber }: { icon: ReactNode; label: string; value: number; sub?: string; tone?: 'mint' | 'cyan' | 'rose' | 'violet'; format?: (n: number) => string }) {
  const tones = {
    mint: 'from-mint-500/25 to-cyan-500/10 text-mint-300',
    cyan: 'from-cyan-500/25 to-sky-500/10 text-cyan-300',
    rose: 'from-rose-500/25 to-red-600/10 text-rose-300',
    violet: 'from-indigo-500/25 to-violet-500/10 text-indigo-300',
  } as const;
  const glows = {
    mint: 'radial-gradient(ellipse_70%_60%_at_100%_0%,rgba(16,185,129,0.14),transparent 70%)',
    cyan: 'radial-gradient(ellipse_70%_60%_at_100%_0%,rgba(6,182,212,0.14),transparent 70%)',
    rose: 'radial-gradient(ellipse_70%_60%_at_100%_0%,rgba(244,63,94,0.16),transparent 70%)',
    violet: 'radial-gradient(ellipse_70%_60%_at_100%_0%,rgba(99,102,241,0.16),transparent 70%)',
  } as const;
  return (
    <StaggerItem>
      <div
        className="glass-panel glass-panel-hover spotlight-host foil relative min-w-0 cursor-default overflow-hidden rounded-3xl p-4 sm:p-5"
        onMouseMove={(e) => {
          // Mouse-tracking radial spotlight: CSS vars consumed by .spotlight.
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
          e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
        }}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: glows[tone] }} />
        <span aria-hidden className="spotlight" />
        <div className="relative min-w-0">
          <p className="font-mono text-[10px] font-semibold uppercase leading-tight tracking-[0.08em] text-fog-400 sm:text-[11px] sm:tracking-[0.16em]">{label}</p>
          <div className="mt-2 flex min-w-0 items-center justify-between gap-2 sm:gap-3">
            <p className="min-w-0 font-display text-[19px] font-semibold tracking-[-0.025em] tabular-nums text-fog-100 sm:text-3xl">
              <CountUpNumber value={value} format={format} />
            </p>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ring-1 ring-white/10 sm:h-11 sm:w-11 sm:rounded-2xl ${tones[tone]}`}>
              {icon}
            </span>
          </div>
          {sub ? <p className="mt-1 font-mono text-xs text-fog-500">{sub}</p> : null}
        </div>
      </div>
    </StaggerItem>
  );
}

/** 4 glass gradient tiles with animated count-up numbers. */
export function KpiStrip({ cards, counts }: { cards: VirtualCard[]; counts: EventCounts | null }) {
  const active = cards.filter((c) => c.status === 'active' && !c.activation_pending).length;
  const balance = cards.reduce((sum, c) => sum + (Number(c.balance_usd) || 0), 0);
  const vetoed = counts?.vetoed ?? 0;
  const events = counts?.total ?? 0;

  return (
    <StaggerGroup className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiTile icon={<CreditCard className="h-5 w-5" />} label="Active virtual cards" value={active} sub={`${cards.length} issued`} />
      <KpiTile icon={<Coins className="h-5 w-5" />} label="Total balance" value={balance} tone="cyan" sub="USD across cards" format={(n) => formatUsd(n, { precise: true })} />
      <KpiTile icon={<ShieldAlert className="h-5 w-5" />} label="Threats vetoed" value={vetoed} tone="rose" sub="deterministic rules" />
      <KpiTile icon={<Webhook className="h-5 w-5" />} label="Webhook events" value={events} tone="violet" sub="live audit trail" />
    </StaggerGroup>
  );
}
