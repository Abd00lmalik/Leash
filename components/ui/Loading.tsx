'use client';

import { LeashMark } from '@/components/LeashLogo';
import { cx } from '@/lib/format';

export function Spinner({ className }: { className?: string }) {
  return (
    <span className={cx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/15 border-t-mint-500', className)} aria-label="Loading" />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-white/[0.05]', className)} />;
}

export function InlineNotice({ tone = 'muted', children, className }: { tone?: 'muted' | 'mint' | 'amber' | 'rose'; children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        'rounded-2xl border px-4 py-3 text-sm leading-relaxed',
        tone === 'muted' && 'border-white/10 bg-white/[0.03] text-fog-300',
        tone === 'mint' && 'border-mint-500/30 bg-mint-500/[0.08] text-mint-200',
        tone === 'amber' && 'border-amber-500/30 bg-amber-500/[0.08] text-amber-200',
        tone === 'rose' && 'border-rose-500/30 bg-rose-500/[0.08] text-rose-200',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Full-screen brand splash while Privy restores the session. */
export function Splash({ label = 'Securing your console…' }: { label?: string }) {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center gap-5">
      <div className="relative">
        <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-mint-500/20 blur-2xl" />
        <div className="animate-[float_3.2s_ease-in-out_infinite] drop-shadow-[0_0_24px_rgba(16,185,129,0.35)]">
          <LeashMark size={56} />
        </div>
      </div>
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-fog-500">{label}</p>
    </div>
  );
}

export function SectionHeader({ eyebrow, title, description, action, className }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div>
        {eyebrow ? <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">{eyebrow}</p> : null}
        <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-fog-100">{title}</h2>
        {description ? <p className="mt-1 max-w-xl text-sm leading-relaxed text-fog-300">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
