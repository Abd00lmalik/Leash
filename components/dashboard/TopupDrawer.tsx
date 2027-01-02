'use client';

import { ArrowUpCircle, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { GradientButton } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Form';
import { InlineNotice } from '@/components/ui/Loading';
import { Drawer } from '@/components/ui/Overlays';
import { pushToast } from '@/components/ui/Toast';
import { ApiError, notifyApiError, useApi } from '@/hooks/useApi';
import { formatUsd } from '@/lib/format';
import type { CreatePaymentResponse, TopupResponse, VirtualCard } from '@/lib/types';
import { useMode } from '@/components/ModeProvider';

const QUICK_AMOUNTS = [10, 25, 50, 100];

/** Top-up sheet: enforces $9 minimum, $10 for a card's first top-up; handles the normal 202 processing answer. */
export function TopupDrawer({
  open,
  onClose,
  card,
  onDone,
  onLivePayment,
}: {
  open: boolean;
  onClose: () => void;
  card: VirtualCard | null;
  onDone: () => void;
  /** Live Mode: the top-up is paid at a hosted checkout instead of instantly. */
  onLivePayment: (checkout: CreatePaymentResponse['payment']) => void;
}) {
  const { request } = useApi();
  const { mode } = useMode();
  const [amount, setAmount] = useState('10');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<TopupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);
  const live = mode === 'live';
  // Vibed minimums: online shopping virtual cards top up from $5 and are on
  // right away; standard cards from $9, with the first top-up at $10.
  const isOnline = card?.type === 'online';
  const isFirstTopup = !!card && !isOnline && card.activation_pending && (card.balance_usd ?? 0) <= 0;
  const minimum = isOnline ? 5 : isFirstTopup ? 10 : 9;
  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed >= minimum;

  useEffect(() => {
    if (open) {
      setResult(null);
      setAmount(isFirstTopup ? '10' : '25');
    }
  }, [open, card?.id, isFirstTopup]);

  async function submit() {
    if (!card || !valid) return;
    setSubmitting(true);
    setError(null);
    try {
      if (live) {
        // Live Mode: hosted USDC checkout; the load lands via payment.completed.
        const response = await request<CreatePaymentResponse>(`/api/cards/${card.id}/topup`, { method: 'POST', body: { amount_usd: parsed } });
        onLivePayment(response.payment);
        onClose();
        return;
      }
      const response = await request<TopupResponse>(`/api/cards/${card.id}/topup`, { method: 'POST', body: { amount_usd: parsed } });
      setResult(response);
      const processing = response.topup?.status === 'processing';
      pushToast({
        title: processing ? 'Top-up processing' : 'Top-up completed',
        message: processing
          ? `${formatUsd(parsed, { precise: true })} is on its way; the topup.completed webhook confirms it in a few minutes.`
          : `${formatUsd(parsed, { precise: true })} added to your virtual card.`,
        variant: processing ? 'pending' : 'success',
      });
      onDone();
    } catch (err) {
      notifyApiError(err);
      // Same rule as card creation: a persistent inline reason, never a toast-only dead end.
      if (err instanceof ApiError) {
        const detail = err.issues?.length ? ` (${err.issues.map((i) => `${i.path}: ${i.message}`).join(' · ')})` : '';
        setError(`${err.code}: ${err.message}${detail}`);
      } else if (err instanceof Error && err.message) {
        setError(err.message);
      } else {
        setError('Something went wrong while topping up. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Top up virtual card"
      description={card ? `${card.label?.trim() || 'Virtual card'} · balance ${formatUsd(card.balance_usd, { precise: true })}` : undefined}
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-mint-500/30 bg-mint-500/[0.08] p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-mint-400" />
              <p className="font-display text-lg font-semibold text-fog-100">
                {result.topup?.status === 'processing' ? 'Processing' : 'Completed'}
              </p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
              <dt className="text-fog-500">Amount</dt>
              <dd className="text-right text-fog-100">{formatUsd(result.topup?.amount_usd ?? parsed, { precise: true })}</dd>
              {result.topup?.charged_usd != null ? (
                <>
                  <dt className="text-fog-500">Charged to API balance</dt>
                  <dd className="text-right text-fog-100">{formatUsd(result.topup.charged_usd, { precise: true })}</dd>
                </>
              ) : null}
              {result.topup?.balance_usd != null ? (
                <>
                  <dt className="text-fog-500">API balance after</dt>
                  <dd className="text-right text-fog-100">{formatUsd(result.topup.balance_usd, { precise: true })}</dd>
                </>
              ) : null}
            </dl>
          </div>
          {result.note ? <InlineNotice tone="muted">{result.note}</InlineNotice> : null}
          <GradientButton variant="mint" onClick={onClose} fullWidth>
            Done
          </GradientButton>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-2">
            {QUICK_AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(String(value))}
                className={`rounded-xl border py-2.5 font-mono text-sm tabular-nums transition ${
                  Number(amount) === value
                    ? 'border-mint-500/50 bg-mint-500/[0.12] text-mint-200 shadow-[0_0_18px_rgba(16,185,129,0.25)]'
                    : 'border-white/10 bg-white/[0.03] text-fog-300 hover:border-white/20'
                }`}
              >
                ${value}
              </button>
            ))}
          </div>
          <Field label="Amount (USD)" hint={isOnline ? 'Online shopping virtual cards top up from $5.' : isFirstTopup ? 'First top-up must be at least $10 (Vibed first_topup_min_usd).' : 'Later top-ups must be at least $9.'} error={!valid ? `Enter a top-up amount of at least $${minimum}.` : null}>
            <Input
              type="number"
              inputMode="decimal"
              min={minimum}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </Field>
          <InlineNotice tone="muted">
            {live
              ? 'Live Mode: you pay this top-up yourself at a hosted USDC checkout on Solana. No platform balance is used.'
              : <>Top-ups usually answer <span className="font-mono text-fog-200">202 processing</span> and land with the{' '}
                 <span className="font-mono text-fog-200">topup.completed</span> webhook. Vibed charges its top-up fee to your API balance.</>}
          </InlineNotice>
          {error ? <InlineNotice tone="rose">{error}</InlineNotice> : null}
          <GradientButton variant="mint" icon={<ArrowUpCircle className="h-4 w-4" />} onClick={submit} loading={submitting} disabled={!valid} fullWidth>
            {live ? `Pay ${valid ? formatUsd(parsed, { precise: true }) : ''} at checkout` : `Top up ${valid ? formatUsd(parsed, { precise: true }) : ''}`}
          </GradientButton>
        </div>
      )}
    </Drawer>
  );
}
