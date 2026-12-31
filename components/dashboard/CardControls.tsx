'use client';

import { Coins, Eye, EyeOff, ExternalLink, Fingerprint, Snowflake, Sparkles, Sun, Zap } from 'lucide-react';
import { useState } from 'react';

import { LivePill, SandboxPill } from '@/components/ui/Pill';
import { CopyButton } from '@/components/ui/CopyButton';
import { GradientButton } from '@/components/ui/Button';
import { pushToast } from '@/components/ui/Toast';
import { CodesPanel } from '@/components/dashboard/CodesPanel';
import { notifyApiError, useApi } from '@/hooks/useApi';
import { formatPan, formatUsd, maskPan, relativeTime, shortId } from '@/lib/format';
import type { RevealDetails, SandboxCardResponse, VirtualCard } from '@/lib/types';

export interface CardControlsProps {
  card: VirtualCard;
  reveal: RevealDetails | null;
  revealLoading: boolean;
  flipped: boolean;
  onToggleReveal: () => void;
  onOpenTopup: () => void;
  onWallet: () => void;
  onRefresh: () => void;
}

/** Controls panel for the virtual card currently at the front of the deck. */
export function CardControls({
  card,
  reveal,
  revealLoading,
  flipped,
  onToggleReveal,
  onOpenTopup,
  onWallet,
  onRefresh,
}: CardControlsProps) {
  const { request } = useApi();
  const [freezing, setFreezing] = useState(false);
  const [activating, setActivating] = useState(false);
  const frozen = card.status === 'frozen';
  const pending = card.activation_pending;
  // Mode stamp comes from the DB row (migration 002), not the card-id prefix:
  // sandbox cards always wear the SANDBOX badge, live cards the LIVE one.
  const isSandboxCard = card.is_test !== false;

  async function toggleFreeze() {
    setFreezing(true);
    try {
      await request(`/api/cards/${card.id}/${frozen ? 'unfreeze' : 'freeze'}`, { method: 'POST' });
      pushToast({
        title: frozen ? 'Virtual card unfrozen' : 'Virtual card frozen',
        message: frozen ? 'New payments are allowed again.' : 'New payments are blocked until you unfreeze it.',
        variant: frozen ? 'success' : 'warning',
      });
      onRefresh();
    } catch (err) {
      notifyApiError(err);
    } finally {
      setFreezing(false);
    }
  }

  async function activateNow() {
    setActivating(true);
    try {
      await request<SandboxCardResponse>(`/api/sandbox/cards/${card.id}/activate`, { method: 'POST' });
      pushToast({ title: 'Virtual card switched on', message: 'Sandbox activation complete; it can pay now.', variant: 'success' });
      onRefresh();
    } catch (err) {
      notifyApiError(err);
    } finally {
      setActivating(false);
    }
  }

  const actionClass =
    'group relative flex flex-col items-start gap-2 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-mint-500/40 hover:bg-mint-500/[0.07] disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-semibold tracking-[-0.025em] text-fog-100">
            {card.label?.trim() || 'Virtual card'}
          </h2>
          <p className="mt-1 font-mono text-xs text-fog-500">
            {maskPan(card.last4)} ·{' '}
            {relativeTime(card.created_at)} · {shortId(card.vibed_card_id, 12)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {isSandboxCard ? <SandboxPill /> : <LivePill />}
          {pending ? (
            <span className="status-pending">Switching on…</span>
          ) : frozen ? (
            <span className="status-frozen">Frozen</span>
          ) : (
            <span className="status-active">Active</span>
          )}
        </div>
      </div>

      {/* Balance */}
      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-fog-500">Balance</p>
          <p className="font-display text-4xl font-semibold tracking-[-0.025em] tabular-nums text-fog-100">{formatUsd(card.balance_usd, { precise: true })}</p>
        </div>
        <button type="button" onClick={onRefresh} className="shrink-0 font-mono text-[11px] text-fog-400 underline-offset-4 transition hover:text-mint-300 hover:underline">
          <span className="sm:hidden">Sync</span>
          <span className="hidden sm:inline">Sync with Vibed</span>
        </button>
      </div>

      {/* Policy */}
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-fog-500">Only pays</dt>
          <dd className="mt-1 truncate font-mono text-xs text-fog-100">{card.allowed_merchant ?? 'Any merchant'}</dd>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-fog-500">Spend cap</dt>
          <dd className="mt-1 font-mono text-xs text-fog-100">{card.max_spend_usd != null ? formatUsd(card.max_spend_usd, { precise: true }) : 'No cap'}</dd>
        </div>
      </dl>
      {card.purpose ? <p className="mt-2 text-xs text-fog-400">Purpose: <span className="text-fog-200">{card.purpose}</span></p> : null}

      {/* Actions */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <GradientButton variant="mint" icon={flipped ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onClick={onToggleReveal} loading={revealLoading} fullWidth className="col-span-2 sm:col-span-1">
          {flipped ? 'Hide card details' : 'Show card details'}
        </GradientButton>
        <GradientButton variant="glass" icon={<Coins className="h-4 w-4" />} onClick={onOpenTopup} fullWidth>
          Top up
        </GradientButton>
        <GradientButton variant={frozen ? 'mint' : 'outline'} icon={frozen ? <Sun className="h-4 w-4" /> : <Snowflake className="h-4 w-4" />} onClick={toggleFreeze} loading={freezing} fullWidth>
          {frozen ? 'Unfreeze' : 'Freeze'}
        </GradientButton>
        <GradientButton variant="glass" icon={<Fingerprint className="h-4 w-4" />} onClick={onWallet} disabled={pending} fullWidth className="col-span-2 sm:col-span-1" title={pending ? 'Switches on after the first top-up' : undefined}>
          Apple Pay / Google Pay
        </GradientButton>
      </div>

      {pending ? (
        <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4">
          <p className="text-sm font-medium text-amber-200">Switching on…</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
            A virtual card switches on a few minutes after its first top-up (polling every 30s). In the sandbox you can switch it on at once.
          </p>
          {isSandboxCard ? (
            <button
              type="button"
              onClick={activateNow}
              disabled={activating}
              className="mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/20 to-orange-600/15 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:border-amber-400/60 disabled:opacity-60"
            >
              <Zap className={`h-3.5 w-3.5 ${activating ? 'animate-pulse' : ''}`} /> Sandbox: Activate now
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Revealed details (desktop convenience, also shown on the card back) */}
      {flipped ? (
        <div className="mt-4 rounded-2xl border border-mint-500/30 bg-mint-500/[0.06] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mint-300">Card details · never stored</p>
            {reveal?.details_url ? (
              <a href={reveal.details_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-mint-200 underline-offset-4 hover:underline">
                Open secure details <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
          </div>
          {reveal?.number ? (
            <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-2">
              <p className="font-mono text-lg font-semibold tabular-nums tracking-[0.08em] text-fog-100">{formatPan(reveal.number)}</p>
              <CopyButton value={reveal.number} label="PAN" />
              <p className="font-mono text-sm text-fog-200">Exp {reveal.expiry ?? 'N/A'}</p>
              <CopyButton value={reveal.expiry} label="Exp" />
              <p className="font-mono text-sm text-fog-200">CVV {reveal.cvv ?? 'N/A'}</p>
              <CopyButton value={reveal.cvv} label="CVV" mono />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4">
        <CodesPanel cardId={card.id} />
      </div>

      <p className="mt-4 flex items-center gap-1.5 font-mono text-[10px] leading-relaxed text-fog-600">
        <Sparkles className="h-3 w-3 text-mint-500/60" /> client_ref {shortId(card.client_ref, 18)} · Vibed {shortId(card.vibed_card_id, 14)}
      </p>
    </div>
  );
}
