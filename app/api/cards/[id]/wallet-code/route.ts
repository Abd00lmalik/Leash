import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse } from '@/lib/api';
import { ensureUser, getCardForUser, logCardEvent, recordIdempotencyKey } from '@/lib/db';
import { createWalletCode, resolveMode } from '@/lib/vibed';

/**
 * POST /api/cards/[id]/wallet-code: prepare Apple Pay / Google Pay.
 *
 * Returns the fresh wallet_link directly to the cardholder so the frontend can
 * show an "Open" button or a QR code. The link is personal and short-lived:
 * it is NEVER stored in Supabase or logged (the card_events row records only
 * that a wallet code was created, and its status).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const mode = resolveMode(req);
    const card = await getCardForUser(id, user.id, mode === 'sandbox');
    if (!card) return cardNotFound(id);

    const idempotencyKey = randomUUID();
    const { data } = await createWalletCode(card.vibed_card_id, idempotencyKey, mode);
    await recordIdempotencyKey(idempotencyKey, 'vibed:cards.wallet-code');

    await logCardEvent({
      card_id: card.id,
      vibed_card_id: card.vibed_card_id,
      event_type: 'wallet_code.created',
      status: data.status ?? null,
      raw_payload: { id: data.id, status: data.status, livemode: data.livemode }, // wallet_link deliberately excluded
      is_test: mode === 'sandbox',
    });

    return Response.json({
      id: data.id ?? card.vibed_card_id,
      status: data.status ?? null,
      // Frontend: "Open" button on phones; QR code on desktop. Never persisted.
      wallet_link: data.wallet_link ?? null,
      note: data.wallet_link
        ? 'Open the wallet_link now on the cardholder phone: it is single-use and short-lived.'
        : 'This virtual card must be added to the wallet by hand (status "manual"): show the card details from GET /api/cards/[id]?reveal=true.',
    });
  } catch (err) {
    return errorResponse(err);
  }
}
