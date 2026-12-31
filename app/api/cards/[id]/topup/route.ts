import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse, parseBody } from '@/lib/api';
import { ensureUser, getCardForUser, logCardEvent, recordIdempotencyKey, syncCardFromVibed } from '@/lib/db';
import { topupSchema } from '@/lib/schemas';
import { getCard, resolveMode, topUpCard } from '@/lib/vibed';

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
