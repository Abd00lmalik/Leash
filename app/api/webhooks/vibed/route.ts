import { createHmac, timingSafeEqual } from 'node:crypto';

import { apiError, errorResponse } from '@/lib/api';
import {
  findCardByVibedId,
  findUserByPrivyId,
  hasIdempotencyKey,
  insertCardIfAbsent,
  logCardEvent,
  recordIdempotencyKey,
  updateCardRow,
} from '@/lib/db';
import { isSandboxKey } from '@/lib/vibed';

/**
 * POST /api/webhooks/vibed: Vibed event receiver.
 *
 * Security-critical, so it is deliberately strict:
 *  1. Reads the RAW request body (req.text()).
 *  2. Verifies X-Vibed-Signature = hex HMAC-SHA256(raw body, VIBED_WEBHOOK_SECRET)
 *     with a constant-time comparison (crypto.timingSafeEqual). Invalid or
 *     missing signature → 401, and the event is never processed.
 *  3. Reads the x-vibed-test header (falls back to livemode / the key type) to
 *     set is_test on every stored event.
 *  4. Skips events already handled (Vibed redelivers the same id).
 *  5. Handles card.issued, card.failed, topup.completed, topup.failed,
 *     card.transaction and card.otp, updating virtual_cards and inserting
 *     card_events rows; unknown event types are logged and acknowledged so
 *     Vibed doesn't redeliver them forever. Always answers 200 fast.
 */

interface VibedWebhookEvent {
  id?: string;
  type?: string;
  created_at?: string;
  livemode?: boolean;
  data?: Record<string, unknown>;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export async function POST(req: Request) {
  // 1) Raw body + signature verification before anything else.
  const raw = await req.text();

  const secret = process.env.VIBED_WEBHOOK_SECRET;
  if (!secret || secret.startsWith('your_')) {
    return apiError(401, 'WEBHOOK_NOT_CONFIGURED', 'VIBED_WEBHOOK_SECRET is not set on the server; cannot verify webhooks.');
  }

  const signature = req.headers.get('x-vibed-signature');
  if (!signature) {
    return apiError(401, 'MISSING_SIGNATURE', 'Missing X-Vibed-Signature header.');
  }

  const expected = createHmac('sha256', secret).update(raw, 'utf8').digest();
  let provided: Buffer;
  try {
    provided = Buffer.from(signature.trim(), 'hex');
  } catch {
    return apiError(401, 'INVALID_SIGNATURE', 'X-Vibed-Signature is not valid hex HMAC-SHA256.');
  }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return apiError(401, 'INVALID_SIGNATURE', 'Signature verification failed.');
  }

  // 2) Parse the (now trusted) payload.
  let event: VibedWebhookEvent;
  try {
    event = JSON.parse(raw) as VibedWebhookEvent;
  } catch {
    return apiError(400, 'INVALID_JSON', 'Webhook body is not valid JSON.');
  }
  if (!event || typeof event.type !== 'string') {
    return apiError(400, 'INVALID_EVENT', 'Webhook payload has no event type.');
  }

  // 3) Test-mode flag for dual-key deployments, in priority order:
  //    a. explicit x-vibed-test header from Vibed,
  //    b. the payload's own livemode field,
  //    c. the card id prefix (pp_test_ / card_test_ are sandbox ids),
  //    d. deployment default: a sandbox-only deployment (test key, no live
  //       key) treats every event as test; a dual-key deployment defaults to
  //       live for unknown card ids.
  const testHeader = req.headers.get('x-vibed-test');
  const cardIdForMode = typeof event.data?.card_id === 'string' ? event.data.card_id : '';
  const looksLikeTestCard = /^(pp_test_|card_test_)/.test(cardIdForMode);
  const isTest = testHeader !== null
    ? testHeader === 'true'
    : event.livemode !== undefined
      ? event.livemode === false
      : looksLikeTestCard || isSandboxKey();

  const eventId = str(event.id) ?? `${event.type}:${str(event.created_at) ?? 'unknown'}`;
  const idempotencyKey = `vibed-event:${eventId}`;
  const data = event.data ?? {};
  const vibedCardId = str(data.card_id);
  const clientRef = str(data.client_ref);

  try {
    // 4) Replay guard, Vibed resends the same event id with backoff.
    //    Check first; the key is only marked as handled AFTER successful
    //    processing, so an internal failure makes Vibed redeliver the event.
    if (await hasIdempotencyKey(idempotencyKey)) {
      return Response.json({ ok: true, duplicate: true });
    }

    // Resolve the local card row (the FK for card_events).
    let card = vibedCardId ? await findCardByVibedId(vibedCardId) : null;
    if (!card && vibedCardId && clientRef && event.type === 'card.issued') {
      // 202 processing path (row not stored yet), or the issuance race, where
      // POST /api/cards is storing the full-policy row at the same moment.
      // insertIfAbsent never fights the unique constraint: if the route wins,
      // its row (with the firewall policy) is kept untouched.
      const owner = await findUserByPrivyId(clientRef);
      if (owner) {
        card = await insertCardIfAbsent({
          user_id: owner.id,
          vibed_card_id: vibedCardId,
          client_ref: clientRef,
          status: str(data.status) ?? 'pending',
          activation_pending: true,
          balance_usd: 0,
          is_test: isTest,
        });
        if (!card) card = await findCardByVibedId(vibedCardId);
      }
    }

    // Shared logging closure: every branch below stores an audit row.
    const logEvent = (fields: {
      event_type: string;
      status?: string | null;
      merchant?: string | null;
      amount_usd?: number | null;
      otp_code?: string | null;
    }) =>
      logCardEvent({
        card_id: card?.id ?? null,
        vibed_card_id: vibedCardId,
        raw_payload: event,
        is_test: isTest,
        ...fields,
      });

    // 5) Event handling.
    switch (event.type) {
      case 'card.issued': {
        const status = str(data.status) ?? 'active';
        if (card) await updateCardRow(card.id, { status, activation_pending: true });
        await logEvent({ event_type: 'card.issued', status });
        break;
      }

      case 'card.failed': {
        const status = str(data.status) ?? 'failed';
        if (card) await updateCardRow(card.id, { status, activation_pending: false });
        await logEvent({ event_type: 'card.failed', status });
        break;
      }

      case 'topup.completed': {
        const amount = num(data.amount_usd);
        const balance = num(data.balance_usd) ?? (card && amount != null ? card.balance_usd + amount : null);
        if (card && balance != null) await updateCardRow(card.id, { balance_usd: balance });
        await logEvent({ event_type: 'topup.completed', status: 'completed', amount_usd: amount });
        break;
      }

      case 'topup.failed': {
        await logEvent({ event_type: 'topup.failed', status: 'failed', amount_usd: num(data.amount_usd) });
        break;
      }

      case 'card.transaction': {
        const amount = num(data.amount_usd);
        const balance = num(data.balance_usd) ?? (card && amount != null ? card.balance_usd + amount : null);
        if (card && balance != null) await updateCardRow(card.id, { balance_usd: balance });
        await logEvent({
          event_type: 'card.transaction',
          status: str(data.status) ?? str(data.type) ?? null,
          merchant: str(data.merchant) ?? str(data.description) ?? null,
          amount_usd: amount,
        });
        break;
      }

      case 'card.otp': {
        await logEvent({
          event_type: 'card.otp',
          status: str(data.kind) ?? null,
          otp_code: str(data.code),
        });
        break;
      }

      // Acknowledged + logged, no card state to mutate.
      case 'balance.low':
      case 'payment.completed':
      case 'payment.failed':
      case 'payment.expired':
      case 'payment.underpaid':
      case 'test.ping':
      default: {
        await logEvent({ event_type: event.type, status: str(data.status) });
        break;
      }
    }
  } catch (err) {
    // Processing failed before the key was marked handled: answer 5xx so
    // Vibed redelivers the event (1/5/15 min, then 1/3/6/12 hours).
    console.error('[webhook:vibed] handler error', event.type, err);
    return errorResponse(err);
  }

  // Fully processed → now mark it handled.
  await recordIdempotencyKey(idempotencyKey, 'webhook:vibed');

  // Answer 200 quickly (Vibed expects it within 8 seconds).
  return Response.json({ ok: true });
}
