'use client';

import { CreditCard } from 'lucide-react';
import { useEffect, useState } from 'react';

import { GradientButton } from '@/components/ui/Button';
import { Field, Input, Segmented, TextArea } from '@/components/ui/Form';
import { InlineNotice } from '@/components/ui/Loading';
import { Modal } from '@/components/ui/Overlays';
import { pushToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { ApiError, notifyApiError, useApi } from '@/hooks/useApi';
import { formatUsd, isValidPhone } from '@/lib/format';
import type { CreateCardResponse, CreatePaymentResponse, VirtualCard } from '@/lib/types';
import { useMode } from '@/components/ModeProvider';

type CardType = 'standard' | 'online';

export interface CreateCardModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (card: VirtualCard) => void;
  /** Live Mode: the card is paid at a hosted checkout instead of appearing instantly. */
  onLivePayment: (checkout: CreatePaymentResponse['payment']) => void;
}

/** Issue a new disposable virtual card (POST /api/cards) with its firewall policy. */
export function CreateCardModal({ open, onClose, onCreated, onLivePayment }: CreateCardModalProps) {
  const { request } = useApi();
  const { user } = useAuth();
  const { mode } = useMode();
  const [label, setLabel] = useState('');
  const [type, setType] = useState<CardType>('standard');
  const [phone, setPhone] = useState('');
  const [allowedMerchant, setAllowedMerchant] = useState('');
  const [maxSpend, setMaxSpend] = useState('25');
  const [purpose, setPurpose] = useState('');
  const [firstLoad, setFirstLoad] = useState('25');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill sensible defaults each time the modal opens (only where empty).
  useEffect(() => {
    if (!open) return;
    setError(null);
    setLabel((prev) => prev || 'OpenAI API Credit');
    setAllowedMerchant((prev) => prev || 'openai.com');
    setFirstLoad((prev) => prev || '25');
  }, [open]);

  const live = mode === 'live';
  // Every blocking condition gets a visible field error, so a disabled button
  // is always explained on screen instead of failing silently.
  const phoneError =
    type === 'standard' && !isValidPhone(phone)
      ? phone.trim().length === 0
        ? 'Cardholder mobile number is required for standard virtual cards (Vibed registers the card with it).'
        : 'International format, e.g. +14155550123'
      : null;
  const labelError = label.trim().length === 0 ? 'Give this virtual card a label so you can tell it apart.' : null;
  const maxSpendNumber = Number(maxSpend);
  const maxSpendError = maxSpend && (!Number.isFinite(maxSpendNumber) || maxSpendNumber <= 0) ? 'Enter a positive amount' : null;
  const firstLoadNumber = Number(firstLoad);
  const firstLoadMin = type === 'online' ? 5 : 10;
  const firstLoadError =
    live && (!firstLoad.trim() || !Number.isFinite(firstLoadNumber) || firstLoadNumber < firstLoadMin)
      ? `Live first load must be at least $${firstLoadMin} (you pay it at the USDC checkout).`
      : null;
  const canSubmit =
    (type === 'online' || isValidPhone(phone)) &&
    !phoneError &&
    !labelError &&
    !maxSpendError &&
    !firstLoadError &&
    (live ? firstLoad.trim().length > 0 && Number.isFinite(firstLoadNumber) && firstLoadNumber > 0 : true) &&
    label.trim().length > 0 &&
    !submitting;
  // Belt and braces: whatever still blocks the submit is spelled out here too.
  const blockers = [
    phoneError && 'cardholder mobile number',
    labelError && 'a label',
    maxSpendError && 'a positive spend cap',
    firstLoadError && `a first load of at least $${firstLoadMin}`,
  ].filter((x): x is string => Boolean(x));

  async function submit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        label: label.trim(),
        type,
        allowed_merchant: allowedMerchant.trim() || undefined,
        max_spend_usd: maxSpend ? maxSpendNumber : undefined,
        purpose: purpose.trim() || undefined,
      };
      if (type === 'standard') body.phone = phone.trim();
      if (live) body.first_load_usd = firstLoadNumber;
      const result = await request<CreateCardResponse | CreatePaymentResponse | { processing: true; note: string }>('/api/cards', {
        method: 'POST',
        body,
      });
      if ('payment' in result && result.payment) {
        // Live Mode: hand the hosted checkout to the payment modal.
        onLivePayment(result.payment);
        onClose();
        return;
      }
      if ('card' in result && result.card) {
        pushToast({
          title: 'Virtual card issued',
          message: `${result.card.label ?? 'Virtual card'} is ready for its first top-up; it switches on a few minutes after that.`,
          variant: 'success',
          duration: 7000,
        });
        onCreated(result.card);
        onClose();
      } else {
        pushToast({ title: 'Issuing your virtual card…', message: 'Vibed is confirming issuance (202). It appears in your deck once confirmed.', variant: 'pending', duration: 8000 });
        onClose();
      }
    } catch (err) {
      notifyApiError(err);
      // Every failure keeps a persistent inline reason in the modal, never a
      // toast-only dead end: the exact code and message are shown here.
      if (err instanceof ApiError) {
        const detail = err.issues?.length ? ` (${err.issues.map((i) => `${i.path}: ${i.message}`).join(' · ')})` : '';
        setError(`${err.code}: ${err.message}${detail}`);
      } else if (err instanceof Error && err.message) {
        setError(err.message);
      } else {
        setError('Something went wrong while issuing the virtual card. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<CreditCard className="h-5 w-5" />}
      title="Get your virtual card"
      description="A disposable virtual card locked to one merchant and a hard spend cap; the Leash policy is baked in."
      size="md"
    >
      <div className="space-y-4">
        <Field label="Type">
          <Segmented<CardType>
            value={type}
            onChange={setType}
            options={[
              { value: 'standard', label: 'Standard · Apple Pay / Google Pay' },
              { value: 'online', label: 'Online only' },
            ]}
          />
        </Field>
        <Field label="Label" error={labelError}>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={50} placeholder="OpenAI API Credit" autoFocus />
        </Field>
        {type === 'standard' ? (
          <Field label="Cardholder mobile number" hint="Vibed registers the virtual card with this number; international format, e.g. +14155550123." error={phoneError}>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+14155550123" inputMode="tel" autoComplete="tel" />
          </Field>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Allowed merchant" hint="The firewall only lets this merchant charge the card.">
            <Input value={allowedMerchant} onChange={(e) => setAllowedMerchant(e.target.value)} placeholder="openai.com" />
          </Field>
          <Field label="Spend cap (USD)" hint="Per-request hard veto above this." error={maxSpendError}>
            <Input type="number" min="1" step="0.01" inputMode="decimal" value={maxSpend} onChange={(e) => setMaxSpend(e.target.value)} placeholder="25" />
          </Field>
        </div>
        {live ? (
          <Field
            label="First load (USD)"
            hint="You pay this at checkout in USDC on Solana; it lands on the card."
            error={firstLoadError}
          >
            <Input
              type="number"
              min={firstLoadMin}
              step="0.01"
              inputMode="decimal"
              value={firstLoad}
              onChange={(e) => setFirstLoad(e.target.value)}
              placeholder="25"
            />
          </Field>
        ) : null}
        <Field label="Purpose" hint="Optional: why this virtual card exists.">
          <TextArea value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={200} rows={2} compact placeholder="Monthly LLM API budget" />
        </Field>
        <InlineNotice tone="muted">
          {type === 'standard'
            ? 'Standard virtual cards need their first top-up of at least $10 and switch on a few minutes later.'
            : 'Online-only virtual cards need no phone, switch on right away and top up from $5; they can’t be added to Apple Pay / Google Pay.'}{' '}
          {live
            ? 'Live Mode: you pay the card and its first load at a hosted USDC checkout, not from any platform balance.'
            : 'Vibed charges the card issuance fee to your API balance (sandbox: fake $1,000).'}
        </InlineNotice>
        {error ? <InlineNotice tone="rose">{error}</InlineNotice> : null}
        {!canSubmit && !submitting && blockers.length > 0 ? (
          <InlineNotice tone="amber">
            Complete {blockers.length === 1 ? blockers[0] : `${blockers.slice(0, -1).join(', ')} and ${blockers[blockers.length - 1]}`} to continue.
          </InlineNotice>
        ) : null}
        <GradientButton variant="mint" loading={submitting} disabled={!canSubmit} onClick={submit} fullWidth icon={<CreditCard className="h-4 w-4" />}>
          {live
            ? `Pay ${firstLoad && Number.isFinite(firstLoadNumber) ? formatUsd(firstLoadNumber, { precise: true }) : ''} at checkout`
            : `Issue virtual card${maxSpend && !maxSpendError ? ` · cap ${formatUsd(maxSpendNumber, { precise: true })}` : ''}`}
        </GradientButton>
        {user?.email ? <p className="text-center font-mono text-[10px] text-fog-600">Signed in as {user.email}</p> : null}
      </div>
    </Modal>
  );
}
