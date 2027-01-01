import 'server-only';

import type { AuthenticatedUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import type { VibedCard } from '@/lib/vibed';

/**
 * Server-side data access helpers: user upsert, card ownership checks, card
 * sync from Vibed state, event/audit logging and idempotency replay guards.
 */

// ---------------------------------------------------------------------------
// Row shapes (mirror supabase/migrations/001_initial_schema.sql)
// ---------------------------------------------------------------------------

export interface UserRow {
  id: string;
  privy_user_id: string;
  email: string | null;
  wallet_address: string | null;
  created_at: string;
}

export interface VirtualCardRow {
  id: string;
  user_id: string;
  vibed_card_id: string;
  client_ref: string;
  label: string | null;
  last4: string | null;
  status: string;
  activation_pending: boolean;
  balance_usd: number;
  allowed_merchant: string | null;
  max_spend_usd: number | null;
  purpose: string | null;
  /** True = sandbox money (vbd_test_ key); false = live USDC (vbd_live_ key). */
  is_test: boolean;
  created_at: string;
  updated_at: string;
}

export interface CardEventRow {
  id: string;
  card_id: string | null;
  vibed_card_id: string | null;
  event_type: string;
  status: string | null;
  merchant: string | null;
  amount_usd: number | null;
  otp_code: string | null;
  raw_payload: unknown;
  is_test: boolean;
  created_at: string;
}

export interface AgentRequestRow {
  id: string;
  user_id: string;
  card_id: string | null;
  requested_merchant: string;
  requested_amount_usd: number;
  justification: string;
  source_prompt: string | null;
  firewall_verdict: 'allow' | 'veto' | 'review';
  risk_score: number;
  risk_reasons: string[];
  created_at: string;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function ensureUser(auth: AuthenticatedUser): Promise<UserRow> {
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from('users')
    .select('*')
    .eq('privy_user_id', auth.privyUserId)
    .maybeSingle();

  if (existing) {
    // Refresh email / wallet only when we actually learned something new.
    const patch: Partial<Pick<UserRow, 'email' | 'wallet_address'>> = {};
    if (auth.email && auth.email !== existing.email) patch.email = auth.email;
    if (auth.walletAddress && auth.walletAddress !== existing.wallet_address) patch.wallet_address = auth.walletAddress;
    if (Object.keys(patch).length === 0) return existing as UserRow;
    const { data: updated } = await supabase
      .from('users')
      .update(patch)
      .eq('id', (existing as UserRow).id)
      .select('*')
      .single();
    return (updated ?? existing) as UserRow;
  }

  const { data: created, error } = await supabase
    .from('users')
    .insert({
      privy_user_id: auth.privyUserId,
      email: auth.email,
      wallet_address: auth.walletAddress,
    })
    .select('*')
    .single();
  if (error) throw new Error(`Failed to create user row: ${error.message}`);
  return created as UserRow;
}

export async function findUserByPrivyId(privyUserId: string): Promise<UserRow | null> {
  const { data } = await getSupabaseAdmin()
    .from('users')
    .select('*')
    .eq('privy_user_id', privyUserId)
    .maybeSingle();
  return (data as UserRow | null) ?? null;
}

// ---------------------------------------------------------------------------
// Virtual cards
// ---------------------------------------------------------------------------

/**
 * Compatibility shim while migration 002 (is_test columns on virtual_cards /
 * agent_requests) has not been applied to this database: Supabase then errors
 * on the mode filter / stamp. Retry once WITHOUT the mode column: before the
 * migration every row is sandbox money (is_test defaults true), so the
 * fallback result is exactly correct. A single server-side warning is logged
 * so the operator knows to run supabase/migrations/002_mode_separation.sql;
 * once the column exists, strict sandbox/live separation applies everywhere.
 */
const MODE_COLUMN_MISSING = /is_test[^.]*?(does not exist|schema cache)/i;
let modeColumnWarned = false;
async function withModeColumn<T>(run: (withMode: boolean) => Promise<T>): Promise<T> {
  try {
    return await run(true);
  } catch (err) {
    const message = (err as Error).message ?? '';
    if (MODE_COLUMN_MISSING.test(message)) {
      if (!modeColumnWarned) {
        modeColumnWarned = true;
        console.warn(
          '[mode] is_test column missing on virtual_cards/agent_requests; run supabase/migrations/002_mode_separation.sql for strict sandbox/live separation.',
        );
      }
      return run(false);
    }
    throw err;
  }
}

export async function listCardsForUser(userId: string, isTest?: boolean): Promise<VirtualCardRow[]> {
  return withModeColumn(async (withMode) => {
    let query = getSupabaseAdmin().from('virtual_cards').select('*').eq('user_id', userId);
    // Sandbox/Live mode switch: only the active mode's cards, never mixed.
    if (withMode) query = query.eq('is_test', isTest ?? true);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw new Error(`Failed to list cards: ${error.message}`);
    return (data ?? []) as VirtualCardRow[];
  });
}

/** Ownership enforcement: the card must exist AND belong to this user. */
export async function getCardForUser(
  cardUuid: string,
  userId: string,
  isTest?: boolean,
): Promise<VirtualCardRow | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cardUuid)) {
    return null; // not a uuid → never exists
  }
  return withModeColumn(async (withMode) => {
    let query = getSupabaseAdmin()
      .from('virtual_cards')
      .select('*')
      .eq('id', cardUuid)
      .eq('user_id', userId); // strict ownership
    // Mode guard: when supplied, the card must belong to the caller's mode.
    // A live request can never see or manage a sandbox card (and vice versa).
    if (withMode) query = query.eq('is_test', isTest ?? true);
    const { data, error } = await query.maybeSingle();
    // Surface schema errors (e.g. is_test missing pre-migration 002) so the
    // withModeColumn fallback can retry; a missing row stays a plain null.
    if (error) throw new Error(error.message);
    return (data as VirtualCardRow | null) ?? null;
  });
}

export async function findCardByVibedId(vibedCardId: string): Promise<VirtualCardRow | null> {
  const { data } = await getSupabaseAdmin()
    .from('virtual_cards')
    .select('*')
    .eq('vibed_card_id', vibedCardId)
    .maybeSingle();
  return (data as VirtualCardRow | null) ?? null;
}

export interface InsertCardInput {
  user_id: string;
  vibed_card_id: string;
  client_ref: string;
  label?: string | null;
  status?: string;
  activation_pending?: boolean;
  balance_usd?: number;
  allowed_merchant?: string | null;
  max_spend_usd?: number | null;
  purpose?: string | null;
  /** Mode stamp: true for sandbox cards, false for live cards. */
  is_test?: boolean;
}

export async function insertCard(input: InsertCardInput): Promise<VirtualCardRow> {
  const { data, error } = await getSupabaseAdmin()
    .from('virtual_cards')
    .insert(input)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to store virtual card: ${error.message}`);
  return data as VirtualCardRow;
}

/**
 * Race-proof upsert for card issuance. Vibed fires the card.issued webhook the
 * moment a card exists, so the webhook handler and POST /api/cards can both
 * try to store the same vibed_card_id. Upsert on that key: whoever lands
 * second updates (or keeps) the row, and a 500 "duplicate key" never reaches
 * the client. Supplied columns win; unsupplied ones keep their stored value
 * (defaultToNull: false), so the webhook's lean row is enriched by the route's
 * full policy instead of clobbering it.
 */
export async function upsertCard(input: InsertCardInput): Promise<VirtualCardRow> {
  return withModeColumn(async (withMode) => {
    const { data, error } = await getSupabaseAdmin()
      .from('virtual_cards')
      .upsert(withMode ? input : { ...input, is_test: undefined }, { onConflict: 'vibed_card_id', defaultToNull: false })
      .select('*')
      .single();
    if (error) throw new Error(`Failed to store virtual card: ${error.message}`);
    return data as VirtualCardRow;
  });
}

/**
 * Webhook-side insert: never throws on the race above (the POST route may have
 * already stored the full-policy row). Returns null when the row already
 * exists so the caller can re-select it.
 */
export async function insertCardIfAbsent(input: InsertCardInput): Promise<VirtualCardRow | null> {
  return withModeColumn(async (withMode) => {
    const { data, error } = await getSupabaseAdmin()
      .from('virtual_cards')
      .upsert(withMode ? input : { ...input, is_test: undefined }, { onConflict: 'vibed_card_id', ignoreDuplicates: true, defaultToNull: false })
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`Failed to store virtual card: ${error.message}`);
    return (data as VirtualCardRow | null) ?? null;
  });
}

/** Patch specific columns on a stored card row (returns the updated row). */
export async function updateCardRow(cardId: string, patch: Partial<VirtualCardRow>): Promise<VirtualCardRow> {
  const { data, error } = await getSupabaseAdmin()
    .from('virtual_cards')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', cardId)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to update card: ${error.message}`);
  return data as VirtualCardRow;
}

/**
 * Sync a stored card row with fresh Vibed state (GET /cards/{id}).
 * Mirrors status, activation_pending, balance_usd and last4. Sensitive fields
 * (number / cvv / wallet_link) are intentionally NOT written here.
 */
export async function syncCardFromVibed(card: VirtualCardRow, vibed: VibedCard): Promise<VirtualCardRow> {
  const status = vibed.frozen === true ? 'frozen' : (vibed.status ?? card.status);
  const patch: Partial<VirtualCardRow> = {
    status,
    // Vibed omits activation_pending once the card has switched on.
    activation_pending: vibed.activation_pending === true ? true : vibed.activation_pending === false ? false : false,
    updated_at: new Date().toISOString(),
  };
  if (vibed.balance_usd != null) patch.balance_usd = vibed.balance_usd;
  if (vibed.last4) patch.last4 = vibed.last4;

  const { data, error } = await getSupabaseAdmin()
    .from('virtual_cards')
    .update(patch)
    .eq('id', card.id)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to sync card state: ${error.message}`);
  return (data as VirtualCardRow) ?? { ...card, ...patch } as VirtualCardRow;
}

// ---------------------------------------------------------------------------
// Card events (audit trail)
// ---------------------------------------------------------------------------

export interface CardEventInput {
  card_id?: string | null;
  vibed_card_id?: string | null;
  event_type: string;
  status?: string | null;
  merchant?: string | null;
  amount_usd?: number | null;
  otp_code?: string | null;
  raw_payload?: unknown;
  is_test?: boolean;
}

export async function logCardEvent(event: CardEventInput): Promise<void> {
  const { error } = await getSupabaseAdmin().from('card_events').insert({
    card_id: event.card_id ?? null,
    vibed_card_id: event.vibed_card_id ?? null,
    event_type: event.event_type,
    status: event.status ?? null,
    merchant: event.merchant ?? null,
    amount_usd: event.amount_usd ?? null,
    otp_code: event.otp_code ?? null,
    raw_payload: event.raw_payload ?? null,
    is_test: event.is_test ?? true,
  });
  if (error) throw new Error(`Failed to log card event: ${error.message}`);
}

export async function listCardEvents(cardId: string, limit = 20): Promise<CardEventRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from('card_events')
    .select('*')
    .eq('card_id', cardId)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));
  if (error) throw new Error(`Failed to list card events: ${error.message}`);
  return (data ?? []) as CardEventRow[];
}

export interface EventCounts {
  total: number;
  vetoed: number;
  allowed: number;
  review: number;
  otp: number;
  transactions: number;
}

/**
 * Every event on every virtual card this user owns (joined through
 * virtual_cards.user_id, so ownership is enforced inside the query).
 */
export async function listEventsForUser(
  userId: string,
  limit = 60,
  isTest?: boolean,
): Promise<CardEventRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from('card_events')
    .select('*, virtual_cards!inner(user_id)')
    .eq('virtual_cards.user_id', userId)
    // Mode switch: events of the active mode only, never mixed.
    .eq('is_test', isTest ?? true)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200));
  if (error) throw new Error(`Failed to list events: ${error.message}`);
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const { virtual_cards: _owner, ...event } = row;
    return event as unknown as CardEventRow;
  });
}

export async function countEventsForUser(userId: string, isTest?: boolean): Promise<EventCounts> {
  const { data, error } = await getSupabaseAdmin()
    .from('card_events')
    .select('event_type, virtual_cards!inner(user_id)')
    .eq('virtual_cards.user_id', userId)
    // Mode switch: KPI stats of the active mode only, never mixed.
    .eq('is_test', isTest ?? true)
    .limit(5000);
  if (error) throw new Error(`Failed to count events: ${error.message}`);
  const counts: EventCounts = { total: 0, vetoed: 0, allowed: 0, review: 0, otp: 0, transactions: 0 };
  for (const row of (data ?? []) as Array<{ event_type: string }>) {
    counts.total += 1;
    switch (row.event_type) {
      case 'firewall.veto':
        counts.vetoed += 1;
        break;
      case 'firewall.allow':
        counts.allowed += 1;
        break;
      case 'firewall.review':
        counts.review += 1;
        break;
      case 'card.otp':
        counts.otp += 1;
        break;
      case 'card.transaction':
        counts.transactions += 1;
        break;
    }
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Agent requests (firewall audit)
// ---------------------------------------------------------------------------

export interface AgentRequestInput {
  user_id: string;
  card_id?: string | null;
  requested_merchant: string;
  requested_amount_usd: number;
  justification: string;
  source_prompt?: string | null;
  firewall_verdict: 'allow' | 'veto' | 'review';
  risk_score: number;
  risk_reasons: string[];
  /** Mode stamp: true for sandbox requests, false for live. */
  is_test?: boolean;
}

export async function logAgentRequest(input: AgentRequestInput): Promise<AgentRequestRow> {
  return withModeColumn(async (withMode) => {
    const { data, error } = await getSupabaseAdmin()
      .from('agent_requests')
      .insert(withMode ? { ...input } : { ...input, is_test: undefined })
      .select('*')
      .single();
    if (error) throw new Error(`Failed to log agent request: ${error.message}`);
    return data as AgentRequestRow;
  });
}

// ---------------------------------------------------------------------------
// Customer payment intents (Live Mode hosted checkouts, POST /payments)
// ---------------------------------------------------------------------------

export interface PaymentIntentRow {
  id: string;
  vibed_payment_id: string;
  user_id: string;
  kind: 'issuance' | 'topup' | string;
  card_id: string | null;
  card_type: string | null;
  label: string | null;
  allowed_merchant: string | null;
  max_spend_usd: number | null;
  card_purpose: string | null;
  amount_usd: number;
  status: string;
  is_test: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentIntentInput {
  vibed_payment_id: string;
  user_id: string;
  kind: 'issuance' | 'topup';
  card_id?: string | null;
  card_type?: 'standard' | 'online' | null;
  label?: string | null;
  allowed_merchant?: string | null;
  max_spend_usd?: number | null;
  card_purpose?: string | null;
  amount_usd: number;
  is_test?: boolean;
}

/** Maps a "table missing" Supabase error to a clean, actionable message. */
function paymentIntentsMissing(err: Error): boolean {
  return /payment_intents[^.]*?(does not exist|schema cache|failed to parse)/i.test(err.message ?? '');
}

export class PaymentsNotMigratedError extends Error {
  constructor() {
    super('The live-payments table is not applied yet. Run supabase/migrations/003_live_payments.sql in the Supabase SQL editor, then retry.');
    this.name = 'PaymentsNotMigratedError';
  }
}

export async function insertPaymentIntent(input: PaymentIntentInput): Promise<PaymentIntentRow> {
  const { data, error } = await getSupabaseAdmin()
    .from('payment_intents')
    .insert(input)
    .select('*')
    .single();
  if (error) {
    if (paymentIntentsMissing(new Error(error.message))) throw new PaymentsNotMigratedError();
    throw new Error(`Failed to store payment intent: ${error.message}`);
  }
  return data as PaymentIntentRow;
}

export async function getPaymentIntent(vibedPaymentId: string): Promise<PaymentIntentRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from('payment_intents')
    .select('*')
    .eq('vibed_payment_id', vibedPaymentId)
    .maybeSingle();
  if (error) {
    if (paymentIntentsMissing(new Error(error.message))) throw new PaymentsNotMigratedError();
    throw new Error(`Failed to read payment intent: ${error.message}`);
  }
  return (data as PaymentIntentRow | null) ?? null;
}

export async function updatePaymentIntentStatus(id: string, status: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from('payment_intents')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(`Failed to update payment intent: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Idempotency (webhook event replay + outbound POST audit)
// ---------------------------------------------------------------------------

/**
 * Replay guard, stage 1: has this key already been recorded?
 * (SELECT-only, checking must never mark the event as handled.)
 */
export async function hasIdempotencyKey(key: string): Promise<boolean> {
  const { data } = await getSupabaseAdmin()
    .from('idempotency_logs')
    .select('id')
    .eq('key', key)
    .maybeSingle();
  return !!data;
}

/**
 * Replay guard, stage 2: record the key as handled. Call this only AFTER the
 * event was fully processed, so a failed delivery gets redelivered cleanly.
 * Concurrent inserts hitting the unique constraint are fine (already handled).
 */
export async function recordIdempotencyKey(key: string, endpoint: string): Promise<void> {
  const { error } = await getSupabaseAdmin().from('idempotency_logs').insert({ key, endpoint });
  if (error && (error as { code?: string }).code !== '23505') {
    // Audit-only: never fail the request because of the audit trail.
  }
}
