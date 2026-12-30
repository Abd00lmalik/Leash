'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

import { cx } from '@/lib/format';

/** One-click copy with a confirmation flash. Never persists anything. */
export function CopyButton({
  value,
  label = 'Copy',
  className,
  mono = false,
}: {
  value: string | null | undefined;
  label?: string;
  className?: string;
  mono?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard unavailable (insecure context) — silently ignore */
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      disabled={!value}
      aria-label={`Copy ${label}`}
      className={cx(
        'group inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-fog-300 transition hover:border-mint-500/40 hover:bg-mint-500/10 hover:text-mint-400 disabled:opacity-40',
        mono && 'font-mono tabular-nums',
        className,
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-mint-400" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}
