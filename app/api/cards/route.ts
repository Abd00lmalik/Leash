import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { apiError, errorResponse, parseBody } from '@/lib/api';
import { ensureUser, upsertCard, listCardsForUser, logCardEvent, recordIdempotencyKey, insertPaymentIntent, PaymentsNotMigratedError } from '@/lib/db';
import { createCardSchema, type CreateCardBody } from '@/lib/schemas';
import { createCard, createPayment, resolveMode } from '@/lib/vibed';

/** GET /api/cards: every virtual card owned by the authenticated user in the active mode. */
export async function GET(req: Request) {
  try {
    const auth = await authenticate(req);
    const user = await ensureUser(auth);
    const mode = resolveMode(req);
    // Sandbox/Live switch: only the active mode's cards, never mixed.
    const cards = await listCardsForUser(user.id, mode === 'sandbox');
    return Response.json({ cards });
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * POST /api/cards: issue a new disposable virtual card via Vibed POST /cards.
 * The user's privy_user_id is the Vibed client_ref. Stores the card with its
 * firewall policy (allowed_merchant / max_spend_usd / purpose) and logs
 * card.issued. Requires `phone` for standard cards (Vibed rule).
 */
export async function POST(req: Request) {
  try {
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const parsed = await parseBody(req, createCardSchema);
    if (!parsed.ok) return parsed.response;
    const body: CreateCardBody = parsed.data;

    if (body.type === 'standard' && !body.phone) {
      return apiError(
        400,
        'PHONE_REQUIRED',
        'Vibed requires the cardholder mobile number for standard virtual cards. Send {"phone": "+14155550123", ...}. (Online shopping cards need none.)',
      );
    }

    const mode = resolveMode(req);
    const isTest = mode === 'sandbox';

    // -------------------------------------------------------------------
    // LIVE MODE: the cardholder pays for the card themselves through Vibed's
    // hosted USDC-on-Solana checkout (POST /payments). The platform's prepaid
    // API balance is never touched; the card is created by the
    // payment.completed webhook once the customer has paid.
    // -------------------------------------------------------------------
    if (mode === 'live') {
      const minimumLoad = body.type === 'online' ? 5 : 10;
      if (body.first_load_usd == null || body.first_load_usd < minimumLoad) {
        return apiError(
          400,
          'BAD_AMOUNT',
          `Live cards need a first load of at least ${minimumLoad} USD, paid by you at checkout.`,
        );
      }

      const idempotencyKey = randomUUID();
      const { data: payment } = await createPayment(
        {
          type: 'card',
          amount_usd: body.first_load_usd,
          client_ref: auth.privyUserId,
          email: body.email ?? auth.email ?? undefined,
          name: body.label,
          card_type: body.type,
          phone: body.type === 'standard' ? body.phone : undefined,
        },
        idempotencyKey,
        'live',
      );
      await recordIdempotencyKey(idempotencyKey, 'vibed:payments.create');
      try {
        // The intent carries the firewall policy chosen at checkout so the
        // payment.completed webhook can create the card with it.
        await insertPaymentIntent({
          vibed_payment_id: payment.id,
          user_id: user.id,
          kind: 'issuance',
          card_type: body.type,
          label: body.label ?? null,
          allowed_merchant: body.allowed_merchant ?? null,
          max_spend_usd: body.max_spend_usd ?? null,
          card_purpose: body.purpose ?? null,
          amount_usd: body.first_load_usd,
          is_test: false,
        });
      } catch (err) {
        if (err instanceof PaymentsNotMigratedError) {
          return apiError(503, 'PAYMENTS_NOT_MIGRATED', err.message);
        }
        throw err;
      }
      await logCardEvent({
        vibed_card_id: null,
        event_type: 'payment.waiting',
        status: payment.status,
        amount_usd: payment.amount_usd ?? body.first_load_usd,
        raw_payload: { payment_id: payment.id, purpose: 'card', amount_usd: body.first_load_usd, policy: { allowed_merchant: body.allowed_merchant ?? null, max_spend_usd: body.max_spend_usd ?? null } },
        is_test: false,
      });
      return Response.json(
        {
          payment: {
            id: payment.id,
            status: payment.status,
            purpose: payment.purpose ?? 'card',
            amount_usd: payment.amount_usd ?? body.first_load_usd,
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
          note: 'Pay the checkout in USDC on Solana. The virtual card is issued with your policy once the payment completes; it appears in your deck automatically.',
        },
        { status: 201 },
      );
    }

    const idempotencyKey = randomUUID();
    const { status, data } = await createCard(
      {
        client_ref: auth.privyUserId,
        name: body.label,
        email: body.email ?? auth.email ?? undefined,
        phone: body.phone,
        type: body.type,
      },
      idempotencyKey,
      mode,
    );
    await recordIdempotencyKey(idempotencyKey, 'vibed:cards.create');

    // 201 → the card exists (status 'active', can be topped up).
    // 202 → issuance still processing; card.issued webhook completes the record.
    if (data.card?.id) {
      // Upsert (not insert): the card.issued webhook can land here first with a
      // lean row, and the unique constraint on vibed_card_id would 500. The
      // upsert always stamps the full policy (label / allowed_merchant / cap /
      // purpose) onto whichever row exists.
      const card = await upsertCard({
        user_id: user.id,
        vibed_card_id: data.card.id,
        client_ref: auth.privyUserId,
        label: body.label ?? null,
        // Issued card: 'active' but cannot pay until its first top-up switches it on.
        status: data.card.status ?? 'pending',
        activation_pending: body.type !== 'online',
        balance_usd: 0,
        allowed_merchant: body.allowed_merchant ?? null,
        max_spend_usd: body.max_spend_usd ?? null,
        purpose: body.purpose ?? null,
        is_test: isTest,
      });
      await logCardEvent({
        card_id: card.id,
        vibed_card_id: card.vibed_card_id,
        event_type: 'card.issued',
        status: card.status,
        raw_payload: data,
        is_test: isTest,
      });
      return Response.json({ card: { ...card, type: body.type }, charged_usd: data.charged_usd ?? null, api_balance_usd: data.balance_usd ?? null }, { status });
    }

    return Response.json(
      {
        processing: true,
        note: 'Card issuance is being confirmed (202). The card.issued webhook (or a GET /api/cards poll) completes the record.',
      },
      { status },
    );
  } catch (err) {
    return errorResponse(err);
  }
}
