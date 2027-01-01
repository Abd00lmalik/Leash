import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse } from '@/lib/api';
import { ensureUser, getPaymentIntent } from '@/lib/db';
import { getPayment } from '@/lib/vibed';

/**
 * GET /api/payments/[id]: status of a hosted checkout the caller started.
 *
 * Proxies Vibed GET /payments/{id} (waiting → paid → processing → completed /
 * failed / expired / underpaid) after verifying the payment intent belongs to
 * the caller. The frontend polls this every few seconds while the cardholder
 * pays. Checkout links/address are never stored server-side; they travel only
 * in the POST /api/cards (live) response to the cardholder.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    // Ownership: the intent (created at checkout start) must be the caller's.
    const intent = await getPaymentIntent(id);
    if (!intent || intent.user_id !== user.id) {
      return cardNotFound(id);
    }

    const { data: payment } = await getPayment(id, intent.is_test ? 'sandbox' : 'live');
    return Response.json({
      payment: {
        id: payment.id,
        status: payment.status,
        purpose: payment.purpose ?? intent.kind,
        card_id: payment.card_id ?? null,
        amount_usd: payment.amount_usd ?? intent.amount_usd,
        pay_amount: payment.pay_amount ?? null,
        received_usdc: payment.received_usdc ?? null,
        error: payment.error ?? null,
        expires_at: payment.expires_at ?? null,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
