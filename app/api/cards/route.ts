import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { apiError, errorResponse, parseBody } from '@/lib/api';
import { ensureUser, upsertCard, listCardsForUser, logCardEvent, recordIdempotencyKey } from '@/lib/db';
import { createCardSchema, type CreateCardBody } from '@/lib/schemas';
import { createCard, resolveMode } from '@/lib/vibed';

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
      return Response.json({ card, charged_usd: data.charged_usd ?? null, api_balance_usd: data.balance_usd ?? null }, { status });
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
