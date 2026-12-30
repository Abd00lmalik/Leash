import { authenticate } from '@/lib/auth';
import { errorResponse } from '@/lib/api';
import { countEventsForUser, ensureUser, listEventsForUser } from '@/lib/db';

/**
 * GET /api/events?limit=60 — live webhook & audit feed for the authenticated
 * user across ALL of their virtual cards (ownership enforced inside the
 * query via virtual_cards.user_id), plus per-type counts for the KPI strip.
 */
export async function GET(req: Request) {
  try {
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const url = new URL(req.url);
    const requested = Number(url.searchParams.get('limit') ?? 60);
    const limit = Number.isFinite(requested) ? requested : 60;

    const [events, counts] = await Promise.all([listEventsForUser(user.id, limit), countEventsForUser(user.id)]);
    return Response.json({ events, counts });
  } catch (err) {
    return errorResponse(err);
  }
}
