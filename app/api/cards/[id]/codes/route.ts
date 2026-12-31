import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse } from '@/lib/api';
import { ensureUser, getCardForUser } from '@/lib/db';
import { getCardCodes, resolveMode } from '@/lib/vibed';

/**
 * GET /api/cards/[id]/codes: one-time verification codes of the last 30
 * minutes (3-D Secure kind payment_3ds, etc.), proxied from Vibed
 * GET /cards/{id}/codes for the cardholder.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const mode = resolveMode(req);
    const card = await getCardForUser(id, user.id, mode === 'sandbox');
    if (!card) return cardNotFound(id);

    const { data } = await getCardCodes(card.vibed_card_id, mode);
    return Response.json(data);
  } catch (err) {
    return errorResponse(err);
  }
}
