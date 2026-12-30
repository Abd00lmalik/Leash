import { randomUUID } from 'node:crypto';

import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse } from '@/lib/api';
import { ensureUser, getCardForUser, logCardEvent, recordIdempotencyKey, updateCardRow } from '@/lib/db';
import { isSandboxKey, sandboxActivateCard } from '@/lib/vibed';

/**
 * POST /api/sandbox/cards/[id]/activate — sandbox-only shortcut that switches
 * a test virtual card on at once (POST /sandbox/cards/{id}/activate) instead
 * of waiting the usual ~30s after the first top-up. Syncs activation_pending:
 * false and status 'active' into Supabase.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const card = await getCardForUser(id, user.id);
    if (!card) return cardNotFound(id);

    if (!isSandboxKey()) {
      return Response.json(
        {
          error: {
            code: 'SANDBOX_ONLY',
            message: 'The sandbox activate endpoint only works with a vbd_test_ key. Swap VIBED_API_KEY for a test key to use it.',
          },
        },
        { status: 400 },
      );
    }

    const idempotencyKey = randomUUID();
    const { data } = await sandboxActivateCard(card.vibed_card_id, idempotencyKey);
    await recordIdempotencyKey(idempotencyKey, 'vibed:sandbox.activate');

    const updated = await updateCardRow(card.id, {
      status: data.status ?? 'active',
      // The sandbox activate response carries no activation_pending once on:
      // absent means switched on.
      activation_pending: data.activation_pending ?? false,
      last4: data.last4 ?? card.last4,
      balance_usd: data.balance_usd ?? card.balance_usd,
    });

    await logCardEvent({
      card_id: card.id,
      vibed_card_id: card.vibed_card_id,
      event_type: 'card.activated',
      status: updated.status,
      raw_payload: data,
      is_test: true,
    });

    return Response.json({ card: updated });
  } catch (err) {
    return errorResponse(err);
  }
}
