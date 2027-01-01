import { randomUUID } from 'node:crypto';
import 'server-only';

/**
 * Typed server-side client for the Vibed white-label Cards API.
 *
 * Reference: https://vibed.cards/llms.txt, OpenAPI: https://vibed.cards/openapi.json
 * All requests carry `Authorization: Bearer <api key for the request's mode>`;
 * every POST sends an `Idempotency-Key` header (auto-generated unless the
 * caller provides one). API keys and everything returned from these calls
 * stay on the server.
 *
 * Sandbox / Live modes (like a wallet's testnet / mainnet):
 *  - 'sandbox' uses VIBED_SANDBOX_API_KEY (falls back to VIBED_API_KEY so
 *    existing single-key deployments keep working). A vbd_test_ key: fake
 *    cards, fake $1,000 balance.
 *  - 'live' uses VIBED_LIVE_API_KEY (vbd_live_). Optional: when unset, live
 *    requests fail fast with 503 LIVE_NOT_CONFIGURED instead of crashing.
 *  - The mode travels per request (resolveMode below): no silent fallback
 *    between keys. Every caller that stamps rows stamps
 *  is_test: mode === 'sandbox'.
 */

// ---------------------------------------------------------------------------
// Mode context (per request, never global mutable state)
// ---------------------------------------------------------------------------

export type VibedMode = 'sandbox' | 'live';

function envKey(name: string): string {
  return (process.env[name] ?? '').trim();
}

/** True when a live API key (vbd_live_) is configured on the server. */
export function liveKeyConfigured(): boolean {
  return envKey('VIBED_LIVE_API_KEY').length > 0;
}

/**
 * True when the deployment is sandbox-only (a sandbox/test key is configured
 * and NO live key is). Used only as a last-resort is_test fallback in the
 * webhook, where the request itself carries no mode.
 */
export function isSandboxKey(): boolean {
  const sandbox = envKey('VIBED_SANDBOX_API_KEY') || envKey('VIBED_API_KEY');
  return sandbox.length > 0 && !liveKeyConfigured();
}

/**
 * Reads the mode for ONE request: the `X-Leash-Mode` header wins, then the
 * `?mode=sandbox|live` query param, then the safe default 'sandbox'. Any
 * unrecognized value is treated as sandbox (never guessed as live).
 */
export function resolveMode(req: Request): VibedMode {
  let raw: string | null = req.headers.get('x-leash-mode');
  if (raw === null) {
    try {
      raw = new URL(req.url).searchParams.get('mode');
    } catch {
      raw = null;
    }
  }
  return raw === 'live' ? 'live' : 'sandbox';
}

function keyFor(mode: VibedMode): string {
  if (mode === 'live') {
    const liveKey = envKey('VIBED_LIVE_API_KEY');
    if (!liveKey) {
      throw new VibedError(503, 'LIVE_NOT_CONFIGURED', 'Live mode API key is not configured yet.');
    }
    return liveKey;
  }
  const sandboxKey = envKey('VIBED_SANDBOX_API_KEY') || envKey('VIBED_API_KEY');
  if (!sandboxKey) {
    throw new VibedError(500, 'VIBED_NOT_CONFIGURED', 'VIBED_SANDBOX_API_KEY (or VIBED_API_KEY) is not set in the server environment.');
  }
  return sandboxKey;
}

export const VIBED_BASE_URL = (process.env.VIBED_BASE_URL ?? 'https://vibed.cards/api/v1').replace(/\/+$/, '');

// ---------------------------------------------------------------------------
// Types (field names follow the OpenAPI spec exactly; optional fields are the
// ones Vibed only returns in some card states).
// ---------------------------------------------------------------------------

export interface VibedCard {
  id: string;
  status: string; // active | frozen | closed | failed | ...
  type?: 'standard' | 'online';
  wallet_method?: 'link' | 'none' | string;
  first_topup_min_usd?: number;
  client_ref?: string;
  name?: string | null;
  email?: string | null;
  created_at?: string;
  last4?: string | null;
  expiry?: string | null;
  balance_usd?: number | null;
  frozen?: boolean | null;
  /** True until a few minutes after the first top-up (card can't pay yet). */
  activation_pending?: boolean | null;
  balance_as_of?: string | null;
  // Present only on ?reveal=true, never persisted, returned to the caller only.
  number?: string;
  cvv?: string;
  billing_address?: string;
  details_url?: string;
  livemode?: boolean;
}

export interface VibedCreateCardResponse {
  card?: VibedCard;
  /** 202 processing: true while issuance is still being confirmed. */
  processing?: boolean;
  charged_usd?: number;
  balance_usd?: number;
  livemode?: boolean;
}

export interface VibedTopupResponse {
  card_id?: string;
  amount_usd?: number;
  charged_usd?: number;
  /** 202 'processing' or 200 'completed'. */
  status?: string;
  message?: string;
  balance_usd?: number;
  livemode?: boolean;
}

export interface VibedWalletCodeResponse {
  id?: string;
  status?: 'link' | 'manual' | string;
  /** Personal, short-lived add-to-Apple-Pay/Google-Pay link. NEVER persisted. */
  wallet_link?: string;
  livemode?: boolean;
}

export interface VibedCardCode {
  code: string;
  kind: string; // e.g. payment_3ds
  received_at?: string;
}

export interface VibedCodesResponse {
  codes?: VibedCardCode[];
  wallet_code_status?: string;
  livemode?: boolean;
}

export interface VibedCardTransaction {
  id?: string;
  description?: string;
  amount_usd?: number;
  currency?: string;
  type?: string;
  status?: string;
  decline_reason?: string | null;
  date?: string;
}

export interface VibedTransactionListResponse {
  data?: VibedCardTransaction[];
  stale?: boolean;
  as_of?: string | null;
  livemode?: boolean;
}

export interface VibedSandboxTransactionResponse {
  card_id?: string;
  transaction?: VibedCardTransaction;
  balance_usd?: number;
  livemode?: boolean;
}

export interface VibedBalanceResponse {
  balance_usd: number;
  livemode?: boolean;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class VibedError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'VibedError';
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Core request helper
// ---------------------------------------------------------------------------

interface RequestOptions {
  method: 'GET' | 'POST';
  path: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  /** Which key to use for this request. Defaults to sandbox. */
  mode?: VibedMode;
}

interface VibedErrorBody {
  error?: { code?: string; message?: string };
}

async function vibedRequest<T>(opts: RequestOptions): Promise<{ status: number; data: T }> {
  const apiKey = keyFor(opts.mode ?? 'sandbox');

  const url = new URL(`${VIBED_BASE_URL}${opts.path}`);
  for (const [key, value] of Object.entries(opts.query ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value);
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (opts.method === 'POST') {
    // Every POST to Vibed carries an Idempotency-Key: a retry never charges twice.
    headers['Idempotency-Key'] = opts.idempotencyKey ?? randomUUID();
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new VibedError(
      502,
      'VIBED_UNREACHABLE',
      `Could not reach the Vibed API at ${VIBED_BASE_URL}: ${(err as Error).message}`,
    );
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }
  const body = (parsed ?? {}) as VibedErrorBody & Record<string, unknown>;

  if (!res.ok) {
    const vibedCode = typeof body.error?.code === 'string' ? body.error.code : undefined;
    const vibedMessage = typeof body.error?.message === 'string' ? body.error.message : undefined;

    if (res.status === 402) {
      throw new VibedError(402, 'INSUFFICIENT_API_BALANCE', 'Top up your Vibed API balance to continue.');
    }
    if (res.status === 409) {
      // Preserve Vibed's precise code (CARD_NOT_ACTIVE / CARD_RETIRED / WALLET_NOT_SUPPORTED …)
      // and fall back to the generic CARD_NOT_READY mapping required by Leash.
      const message = vibedMessage
        ? `This virtual card is not ready or not switched on yet. (${vibedMessage})`
        : 'This virtual card is not ready or not switched on yet.';
      throw new VibedError(409, vibedCode ?? 'CARD_NOT_READY', message);
    }
    throw new VibedError(
      res.status,
      vibedCode ?? `HTTP_${res.status}`,
      vibedMessage ?? `Vibed API error (HTTP ${res.status}).`,
    );
  }

  return { status: res.status, data: body as T };
}

// ---------------------------------------------------------------------------
// Card lifecycle
// ---------------------------------------------------------------------------

export interface CreateCardInput {
  client_ref: string;
  /** Cardholder label shown in the Vibed dashboard (max 50 chars). */
  name?: string;
  email?: string | null;
  /** Required by Vibed for standard cards (international format, e.g. +14155550123). */
  phone?: string;
  type?: 'standard' | 'online';
  cardholder?: {
    first_name: string;
    last_name: string;
    birth_date: string; // YYYY-MM-DD, 18+
    phone: string;
    country: string; // 2 letters, e.g. US
  };
}

export async function createCard(input: CreateCardInput, idempotencyKey?: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<VibedCreateCardResponse>({
    method: 'POST',
    path: '/cards',
    body: input,
    idempotencyKey,
    mode,
  });
}

export async function getCard(vibedCardId: string, opts: { reveal?: boolean; mode?: VibedMode } = {}) {
  return vibedRequest<VibedCard>({
    method: 'GET',
    path: `/cards/${encodeURIComponent(vibedCardId)}`,
    query: { reveal: opts.reveal ? 'true' : undefined },
    mode: opts.mode,
  });
}

export async function listCards(clientRef?: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<{ data?: VibedCard[] }>({
    method: 'GET',
    path: '/cards',
    query: { client_ref: clientRef },
    mode,
  });
}

export interface TopupGuard {
  /** Card type from Vibed: online cards top up from 5 USD, standard from 9. */
  cardType?: 'standard' | 'online' | string;
  /** Minimum for a card's first top-up (Vibed first_topup_min_usd, default 10). */
  firstTopupMinUsd?: number;
  /** True while the card has never been topped up. */
  isFirstTopup?: boolean;
}

export async function topUpCard(
  vibedCardId: string,
  amountUsd: number,
  guard: TopupGuard = {},
  idempotencyKey?: string,
  mode: VibedMode = 'sandbox',
) {
  // Client-side guards before we ever hit Vibed: online cards 5 USD, standard
  // cards 9 USD, and a standard card's first top-up at least first_topup_min_usd (10 USD).
  const min =
    guard.cardType === 'online' ? 5 : guard.isFirstTopup ? Math.max(9, guard.firstTopupMinUsd ?? 10) : 9;
  if (!(amountUsd >= min)) {
    const why =
      guard.cardType === 'online'
        ? 'top-ups on an online shopping virtual card start at 5 USD'
        : guard.isFirstTopup
          ? `a virtual card's first top-up must be at least ${min} USD (Vibed first_topup_min_usd)`
          : 'later top-ups must be at least 9 USD';
    throw new VibedError(400, 'BAD_AMOUNT', `Amount must be at least ${min} USD: ${why}.`);
  }
  return vibedRequest<VibedTopupResponse>({
    method: 'POST',
    path: `/cards/${encodeURIComponent(vibedCardId)}/topup`,
    body: { amount: amountUsd },
    idempotencyKey,
    mode,
  });
}

export async function freezeCard(vibedCardId: string, idempotencyKey?: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<{ id?: string; status?: string; livemode?: boolean }>({
    method: 'POST',
    path: `/cards/${encodeURIComponent(vibedCardId)}/freeze`,
    body: {},
    idempotencyKey,
    mode,
  });
}

export async function unfreezeCard(vibedCardId: string, idempotencyKey?: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<{ id?: string; status?: string; livemode?: boolean }>({
    method: 'POST',
    path: `/cards/${encodeURIComponent(vibedCardId)}/unfreeze`,
    body: {},
    idempotencyKey,
    mode,
  });
}

// ---------------------------------------------------------------------------
// Codes, wallet link, transactions, balance
// ---------------------------------------------------------------------------

export async function getCardCodes(vibedCardId: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<VibedCodesResponse>({
    method: 'GET',
    path: `/cards/${encodeURIComponent(vibedCardId)}/codes`,
    mode,
  });
}

/** The returned wallet_link is personal and short-lived: never store or log it. */
export async function createWalletCode(vibedCardId: string, idempotencyKey?: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<VibedWalletCodeResponse>({
    method: 'POST',
    path: `/cards/${encodeURIComponent(vibedCardId)}/wallet-code`,
    body: {},
    idempotencyKey,
    mode,
  });
}

export async function getCardTransactions(vibedCardId: string, mode: VibedMode = 'sandbox') {
  return vibedRequest<VibedTransactionListResponse>({
    method: 'GET',
    path: `/cards/${encodeURIComponent(vibedCardId)}/transactions`,
    mode,
  });
}

export async function getApiBalance(mode: VibedMode = 'sandbox') {
  return vibedRequest<VibedBalanceResponse>({ method: 'GET', path: '/balance', mode });
}

// ---------------------------------------------------------------------------
// Customer payments (POST /payments): hosted USDC-on-Solana checkout
// ---------------------------------------------------------------------------

export interface VibedPayment {
  id: string;
  object?: 'payment';
  status: string; // waiting | paid | processing | completed | failed | expired | underpaid
  purpose?: 'card' | 'topup' | string;
  card_type?: 'standard' | 'online' | null;
  /** The Vibed card this payment loads (new-card payments fill it once completed). */
  card_id?: string | null;
  client_ref?: string | null;
  amount_usd?: number;
  price_usd?: number;
  fee_usd?: number;
  /** Total the customer pays in USDC (price + fee). */
  pay_amount?: number;
  pay_currency?: 'USDC' | string;
  pay_network?: 'solana' | string;
  /** One-time USDC address. Shown to the paying customer only; never stored. */
  pay_address?: string;
  checkout_url?: string;
  solana_pay_url?: string;
  received_usdc?: number;
  error?: string | null;
  expires_at?: string | null;
}

export interface CreatePaymentInput {
  /** 'card' = a new card (first load), 'topup' = load an existing card. */
  type: 'card' | 'topup';
  /** Vibed card id (type topup). */
  card_id?: string;
  /** USD that goes on the card (top-up min 9; new card min 10; online cards min 5). */
  amount_usd: number;
  client_ref?: string;
  email?: string;
  name?: string;
  card_type?: 'standard' | 'online';
  /** Required for type card (not card_type online), checked before payment. */
  phone?: string;
}

/** Hosted customer payment: the customer pays USDC themselves; zero prepaid API balance needed. */
export async function createPayment(input: CreatePaymentInput, idempotencyKey?: string, mode: VibedMode = 'live') {
  return vibedRequest<VibedPayment>({
    method: 'POST',
    path: '/payments',
    body: input,
    idempotencyKey,
    mode,
  });
}

/** Payment status (waiting → paid → processing → completed / failed / expired / underpaid). */
export async function getPayment(paymentId: string, mode: VibedMode = 'live') {
  return vibedRequest<VibedPayment>({
    method: 'GET',
    path: `/payments/${encodeURIComponent(paymentId)}`,
    mode,
  });
}

// ---------------------------------------------------------------------------
// Sandbox helpers (vbd_test_ keys only: fake cards, fake $1,000 balance).
// These always use the sandbox key: they are, by definition, sandbox-only.
// ---------------------------------------------------------------------------

export async function sandboxActivateCard(vibedCardId: string, idempotencyKey?: string) {
  return vibedRequest<VibedCard>({
    method: 'POST',
    path: `/sandbox/cards/${encodeURIComponent(vibedCardId)}/activate`,
    body: {},
    idempotencyKey,
    mode: 'sandbox',
  });
}

export interface SandboxTransactionPayload {
  amount_usd: number;
  merchant: string;
  outcome: 'approved' | 'declined';
}

export async function sandboxSimulateTransaction(vibedCardId: string, payload: SandboxTransactionPayload, idempotencyKey?: string) {
  return vibedRequest<VibedSandboxTransactionResponse>({
    method: 'POST',
    path: `/sandbox/cards/${encodeURIComponent(vibedCardId)}/transactions`,
    body: payload,
    idempotencyKey,
    mode: 'sandbox',
  });
}

export async function sandboxPayPayment(paymentId: string, idempotencyKey?: string) {
  return vibedRequest<Record<string, unknown>>({
    method: 'POST',
    path: `/sandbox/payments/${encodeURIComponent(paymentId)}/pay`,
    body: {},
    idempotencyKey,
    mode: 'sandbox',
  });
}

export async function sandboxReset(idempotencyKey?: string) {
  return vibedRequest<{ reset?: boolean; balance_usd?: number; livemode?: boolean }>({
    method: 'POST',
    path: '/sandbox/reset',
    body: {},
    idempotencyKey,
    mode: 'sandbox',
  });
}
