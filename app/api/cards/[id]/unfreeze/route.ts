import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse } from '@/lib/api';
import { ensureUser, getCardForUser, logCardEvent, recordIdempotencyKey, updateCardRow } from '@/lib/db';
import { resolveMode, unfreezeCard } from '@/lib/vibed';

/** POST /api/cards/[id]/unfreeze: turns the virtual card back on. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const mode = resolveMode(req);
    const card = await getCardForUser(id, user.id, mode === 'sandbox');
    if (!card) return cardNotFound(id);

    const idempotencyKey = randomUUID();
    const { data } = await unfreezeCard(card.vibed_card_id, idempotencyKey, mode);
    await recordIdempotencyKey(idempotencyKey, 'vibed:cards.unfreeze');

    const status = data.status ?? 'active';
    const updated = await updateCardRow(card.id, { status });

    await logCardEvent({
      card_id: card.id,
      vibed_card_id: card.vibed_card_id,
      event_type: 'card.unfrozen',
      status,
      raw_payload: data,
      is_test: mode === 'sandbox',
    });

    return Response.json({ card: updated });
  } catch (err) {
    return errorResponse(err);
  }
}
