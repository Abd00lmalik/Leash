'use client';

import { cx } from '@/lib/format';

export type PillVariant = 'mint' | 'amber' | 'rose' | 'glass' | 'cyan' | 'violet';

export function Pill({
  children,
  variant = 'glass',
  pulse = false,
  className,
  mono = false,
}: {
  children: React.ReactNode;
  variant?: PillVariant;
  pulse?: boolean;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span className={cx('pill', `pill-${variant}`, pulse && 'pill-pulse', mono && 'font-mono', className)}>
      {children}
    </span>
  );
}

export function SandboxPill({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-gradient-to-r from-amber-500/15 to-orange-600/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300',
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 shadow-[0_0_8px_rgba(245,158,11,0.7)]" />
      Sandbox
    </span>
  );
}

/** Card lifecycle pill: amber pulsing while switching on, rose when frozen, mint when active. */
export function CardStatusPill({ card, className }: { card: { status: string; activation_pending: boolean }; className?: string }) {
  if (card.activation_pending) {
    return (
      <Pill variant="amber" pulse className={className}>
        Switching on…
      </Pill>
    );
  }
  if (card.status === 'frozen') {
    return (
      <Pill variant="rose" className={className}>
        Frozen
      </Pill>
    );
  }
  if (card.status === 'failed' || card.status === 'closed') {
    return (
      <Pill variant="rose" className={className}>
        {card.status === 'closed' ? 'Closed' : 'Failed'}
      </Pill>
    );
  }
  if (card.status === 'active') {
    return (
      <Pill variant="mint" className={className}>
        Active
      </Pill>
    );
  }
  return (
    <Pill variant="glass" className={className}>
      {card.status}
    </Pill>
  );
}

export function VerdictPill({ verdict, className }: { verdict: 'allow' | 'veto' | 'review'; className?: string }) {
  const variant: PillVariant = verdict === 'allow' ? 'mint' : verdict === 'veto' ? 'rose' : 'amber';
  return (
    <Pill variant={variant} pulse={verdict === 'veto'} className={className}>
      {verdict === 'allow' ? 'ALLOW' : verdict === 'veto' ? 'VETO' : 'REVIEW'}
    </Pill>
  );
}
