import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse } from '@/lib/api';
import { ensureUser, getCardForUser, listCardEvents, syncCardFromVibed } from '@/lib/db';
import { getCard, resolveMode, type VibedCard } from '@/lib/vibed';

/**
 * GET /api/cards/[id]?reveal=true
 *
 * Fetches live state from Vibed GET /cards/{vibed_card_id}, syncs status /
 * activation_pending / balance_usd / last4 into Supabase, and returns the card
 * plus its recent events. With ?reveal=true the sensitive card details
 * (number / cvv / expiry / billing_address / details_url) are forwarded to the
 * cardholder response only, never cached or stored in Supabase.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const mode = resolveMode(req);

    // Strict ownership: virtual_cards.user_id === users.id. The mode filter
    // inside means a live request can never touch a sandbox card (and vice versa).
    const card = await getCardForUser(id, user.id, mode === 'sandbox');
    if (!card) return cardNotFound(id);

    const url = new URL(req.url);
    const reveal = url.searchParams.get('reveal') === 'true';

    const { data: vibedCard } = await getCard(card.vibed_card_id, { reveal, mode });
    const synced = await syncCardFromVibed(card, vibedCard);
    const events = await listCardEvents(card.id);

    // Card type is a pass-through (never stored): the top-up minimums and the
    // switch-on expectations differ for online shopping cards (from $5, on
    // right away) vs standard cards (from $9, switch-on wait).
    const payload: Record<string, unknown> = { card: { ...synced, type: vibedCard.type ?? null }, events };
    if (reveal) {
      // Pass-through only: PAN / CVV / details_url are shown to the cardholder
      // and never persisted or logged.
      payload.reveal = {
        number: (vibedCard as VibedCard).number ?? null,
        cvv: (vibedCard as VibedCard).cvv ?? null,
        expiry: (vibedCard as VibedCard).expiry ?? null,
        billing_address: (vibedCard as VibedCard).billing_address ?? null,
        details_url: (vibedCard as VibedCard).details_url ?? null,
        name: (vibedCard as VibedCard).name ?? null,
      };
      if ((vibedCard as VibedCard).details_url) {
        payload.reveal_note =
          'Vibed returned a single-use details_url: open it for the cardholder immediately; never store it.';
      }
    }
    return Response.json(payload);
  } catch (err) {
    return errorResponse(err);
  }
}
