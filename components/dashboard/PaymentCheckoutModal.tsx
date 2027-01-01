'use client';

import { CheckCircle2, Coins, ExternalLink, QrCode, ShieldCheck, Timer, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';

import { CopyButton } from '@/components/ui/CopyButton';
import { GradientButton } from '@/components/ui/Button';
import { InlineNotice } from '@/components/ui/Loading';
import { Modal } from '@/components/ui/Overlays';
import { useApi } from '@/hooks/useApi';
import { formatUsd } from '@/lib/format';
import type { PaymentCheckout, PaymentStatusResponse } from '@/lib/types';

const POLL_MS = 5000;
/** Cap active polling (webhooks land the card regardless). */
const MAX_POLLS = 60;

/**
 * Hosted USDC-on-Solana checkout for Live Mode (Vibed POST /payments): the
 * cardholder pays for a new card or top-up themselves, so the platform's
 * prepaid API balance is never touched. Shows the QR/address, opens the
 * checkout page, and polls the payment status until it completes; the card
 * itself lands via the payment.completed webhook.
 */
export function PaymentCheckoutModal({
  open,
  onClose,
  checkout,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  checkout: PaymentCheckout | null;
  onCompleted: () => void;
}) {
  const { request } = useApi();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const polls = useRef(0);
  const completedRef = useRef(false);

  const terminal = status === 'completed' || status === 'failed' || status === 'expired' || status === 'underpaid';

  useEffect(() => {
    polls.current = 0;
    completedRef.current = false;
    setStatus(checkout?.status ?? 'waiting');
    setError(null);
    setPolling(false);
  }, [checkout?.id, open]);

  useEffect(() => {
    if (!open || !checkout || terminal || completedRef.current) return;
    let cancelled = false;
    setPolling(true);
    const timer = window.setInterval(async () => {
      if (cancelled || completedRef.current) return;
      polls.current += 1;
      if (polls.current > MAX_POLLS) {
        window.clearInterval(timer);
        setPolling(false);
        setError('Still processing. Your card lands automatically the moment the payment completes; watch the deck.');
        return;
      }
      try {
        const res = await request<PaymentStatusResponse>(`/api/payments/${checkout.id}`);
        if (cancelled || !res.payment) return;
        setStatus(res.payment.status);
        setError(res.payment.error ?? null);
        if (res.payment.status === 'completed') {
          completedRef.current = true;
          window.clearInterval(timer);
          setPolling(false);
          onCompleted();
        } else if (['failed', 'expired', 'underpaid'].includes(res.payment.status)) {
          completedRef.current = true;
          window.clearInterval(timer);
          setPolling(false);
        }
      } catch {
        // Transient poll failure: keep trying until the cap.
      }
    }, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, checkout, terminal, request, onCompleted]);

  if (!checkout) return null;

  const payAmount = checkout.pay_amount;
  const address = checkout.pay_address;

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<Coins className="h-5 w-5" />}
      title="Pay with USDC on Solana"
      description="You pay this checkout yourself: the virtual card is issued (or loaded) the moment your payment completes. No platform balance is used."
      size="md"
    >
      <div className="space-y-4">
        {terminal ? (
          <InlineNotice tone={status === 'completed' ? 'mint' : 'rose'}>
            {status === 'completed'
              ? 'Payment completed. Your virtual card is on its way: it appears in the deck and switches on a few minutes after loading.'
              : `Payment ${status}${error ? `: ${error}` : '.'} If money left your wallet it sits in the platform balance; contact support.`}
          </InlineNotice>
        ) : (
          <>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start sm:gap-5">
              <div className="rounded-3xl border border-white/10 bg-white p-3 shadow-[0_0_40px_rgba(16,185,129,0.18)]">
                {checkout.checkout_url ? (
                  <QRCodeSVG value={checkout.checkout_url} size={168} bgColor="#ffffff" fgColor="#05070B" level="M" />
                ) : (
                  <div className="flex h-[168px] w-[168px] items-center justify-center text-obsidian-950/50">
                    <QrCode className="h-10 w-10" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-fog-500">You pay</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-fog-100">
                    {payAmount != null ? `${payAmount} USDC` : formatUsd(checkout.amount_usd, { precise: true })}
                  </p>
                  {payAmount != null && payAmount !== checkout.amount_usd ? (
                    <p className="text-[11px] text-fog-500">
                      {formatUsd(checkout.amount_usd, { precise: true })} on the card{checkout.fee_usd != null ? ` · fee ${formatUsd(checkout.fee_usd, { precise: true })}` : ''}
                    </p>
                  ) : null}
                </div>
                {address ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                    <p className="truncate font-mono text-[11px] text-fog-300">{address}</p>
                    <CopyButton value={address} label="Address" />
                  </div>
                ) : null}
                <p className="flex items-center gap-1.5 text-[11px] text-fog-500">
                  <Timer className="h-3 w-3" /> One-time address · link valid 24 hours
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              {checkout.checkout_url ? (
                <GradientButton
                  variant="mint"
                  icon={<ExternalLink className="h-4 w-4" />}
                  onClick={() => window.open(checkout.checkout_url ?? undefined, '_blank', 'noopener,noreferrer')}
                  fullWidth
                >
                  Open checkout page
                </GradientButton>
              ) : null}
              {checkout.solana_pay_url ? (
                <GradientButton
                  variant="glass"
                  onClick={() => window.open(checkout.solana_pay_url ?? undefined, '_blank', 'noopener,noreferrer')}
                  fullWidth
                >
                  Pay in Solana wallet
                </GradientButton>
              ) : null}
            </div>

            <p className="flex items-center justify-between gap-3 text-[11px] text-fog-500">
              <span className="inline-flex items-center gap-1.5">
                {polling ? <span className="spinner" /> : <CheckCircle2 className="h-3.5 w-3.5 text-mint-500/70" />}
                {polling ? `Watching the payment (status: ${status ?? 'waiting'})…` : 'Live status from the blockchain'}
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-mint-500/70" /> Vibed hosted checkout
              </span>
            </p>
          </>
        )}

        {status === 'completed' ? (
          <div className="flex items-center gap-2 rounded-xl border border-mint-500/30 bg-mint-500/10 px-3 py-2 text-xs text-mint-100">
            <CheckCircle2 className="h-4 w-4" /> The card appears in your deck automatically; it switches on a few minutes after loading.
          </div>
        ) : null}
        {terminal && status !== 'completed' ? (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">
            <XCircle className="h-4 w-4" /> This checkout can no longer complete.
          </div>
        ) : null}

        <GradientButton variant="glass" onClick={onClose} fullWidth>
          {status === 'completed' ? 'Done' : 'Close and pay later'}
        </GradientButton>
      </div>
    </Modal>
  );
}
