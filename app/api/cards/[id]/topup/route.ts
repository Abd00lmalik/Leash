import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { apiError, cardNotFound, errorResponse, parseBody } from '@/lib/api';
import { ensureUser, getCardForUser, logCardEvent, recordIdempotencyKey, syncCardFromVibed, insertPaymentIntent, PaymentsNotMigratedError } from '@/lib/db';
import { topupSchema } from '@/lib/schemas';
import { createPayment, getCard, resolveMode, topUpCard } from '@/lib/vibed';

/**
 * POST /api/cards/[id]/topup: { amount_usd }
 *
 * Client-side guard: minimum 9 USD (online shopping cards 5 USD); a standard
 * card's first top-up at least first_topup_min_usd (10 USD). Calls Vibed
 * POST /cards/{id}/topup and handles the usual 202 'processing' answer
 * cleanly (topup.completed webhook lands the money on the card).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const mode = resolveMode(req);
    const isTest = mode === 'sandbox';

    const card = await getCardForUser(id, user.id, isTest);
    if (!card) return cardNotFound(id);

    const parsed = await parseBody(req, topupSchema);
    if (!parsed.ok) return parsed.response;
    const { amount_usd } = parsed.data;

    // -------------------------------------------------------------------
    // LIVE MODE: the cardholder pays the top-up themselves through Vibed's
    // hosted USDC-on-Solana checkout; the prepaid API balance is untouched
    // and the load lands via the payment.completed webhook.
    // -------------------------------------------------------------------
    if (mode === 'live') {
      // Vibed enforces the exact minimums itself (9 USD top-up, 5 for online
      // shopping cards); guard the absolute floor locally so a nonsense
      // amount fails fast with a clear reason instead of a round-trip.
      if (!(amount_usd >= 5)) {
        return apiError(
          400,
          'BAD_AMOUNT',
          'Top-ups must be at least 9 USD (5 USD on online shopping virtual cards), paid at checkout.',
        );
      }
      const idempotencyKey = randomUUID();
      const { data: payment } = await createPayment(
        {
          type: 'topup',
          card_id: card.vibed_card_id,
          amount_usd,
          client_ref: auth.privyUserId,
        },
        idempotencyKey,
        'live',
      );
      await recordIdempotencyKey(idempotencyKey, 'vibed:payments.topup');
      try {
        await insertPaymentIntent({
          vibed_payment_id: payment.id,
          user_id: user.id,
          kind: 'topup',
          card_id: card.id,
          amount_usd,
          is_test: false,
        });
      } catch (err) {
        if (err instanceof PaymentsNotMigratedError) {
          return apiError(503, 'PAYMENTS_NOT_MIGRATED', err.message);
        }
        throw err;
      }
      await logCardEvent({
        card_id: card.id,
        vibed_card_id: card.vibed_card_id,
        event_type: 'payment.waiting',
        status: payment.status,
        amount_usd,
        raw_payload: { payment_id: payment.id, purpose: 'topup', amount_usd },
        is_test: false,
      });
      return Response.json(
        {
          payment: {
            id: payment.id,
            status: payment.status,
            purpose: payment.purpose ?? 'topup',
            amount_usd: payment.amount_usd ?? amount_usd,
            price_usd: payment.price_usd ?? null,
            fee_usd: payment.fee_usd ?? null,
            pay_amount: payment.pay_amount ?? null,
            pay_currency: payment.pay_currency ?? 'USDC',
            pay_network: payment.pay_network ?? 'solana',
            pay_address: payment.pay_address ?? null,
            checkout_url: payment.checkout_url ?? null,
            solana_pay_url: payment.solana_pay_url ?? null,
            expires_at: payment.expires_at ?? null,
          },
          note: 'Pay the checkout in USDC on Solana. The top-up lands on this virtual card once the payment completes.',
        },
        { status: 201 },
      );
    }

    // Sandbox: direct load from the (fake) prepaid API balance, exactly as before.

    // Fresh Vibed state decides whether this is the card's first top-up.
    const { data: vibedCard } = await getCard(card.vibed_card_id, { mode });
    const synced = await syncCardFromVibed(card, vibedCard);

    const cardType = vibedCard.type ?? 'standard';
    const isFirstTopup = cardType !== 'online' && synced.activation_pending && synced.balance_usd <= 0;

    const idempotencyKey = randomUUID();
    const { status, data } = await topUpCard(
      card.vibed_card_id,
      amount_usd,
      {
        cardType,
        firstTopupMinUsd: vibedCard.first_topup_min_usd ?? 10,
        isFirstTopup,
      },
      idempotencyKey,
      mode,
    );
    await recordIdempotencyKey(idempotencyKey, 'vibed:cards.topup');

    await logCardEvent({
      card_id: card.id,
      vibed_card_id: card.vibed_card_id,
      event_type: 'topup.requested',
      status: data.status ?? (status === 202 ? 'processing' : 'completed'),
      amount_usd: data.amount_usd ?? amount_usd,
      raw_payload: data,
      is_test: isTest,
    });

    // 202 = processing (the issuer confirms loads), not an error.
    return Response.json(
      {
        topup: data,
        note:
          data.status === 'processing'
            ? 'Top-up is processing; the topup.completed webhook confirms it in a few minutes.'
            : null,
        card: { ...synced, balance_usd: vibedCard.balance_usd ?? synced.balance_usd },
      },
      { status },
    );
  } catch (err) {
    return errorResponse(err);
  }
}
