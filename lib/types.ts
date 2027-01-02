/**
 * Client-safe shared types for the Leash API. The server modules in `lib/` are
 * guarded by `server-only`, so UI code imports its shapes from here instead.
 * Field names mirror `app/api/**` responses exactly.
 */

export type CardStatus = 'pending' | 'active' | 'frozen' | 'closed' | 'failed' | string;

export interface VirtualCard {
  id: string;
  user_id: string;
  vibed_card_id: string;
  client_ref: string;
  label: string | null;
  last4: string | null;
  status: CardStatus;
  activation_pending: boolean;
  balance_usd: number;
  allowed_merchant: string | null;
  max_spend_usd: number | null;
  purpose: string | null;
  /** Mode stamp from the DB: true = sandbox money, false = live USDC. */
  is_test: boolean;
  /**
   * Card type, pass-through from Vibed on card detail / create responses
   * ('standard' | 'online'). Not a stored column: online cards top up from
   * $5 and need no switch-on wait, so the UI needs the type for correct
   * minimums. Absent on list responses.
   */
  type?: 'standard' | 'online' | string | null;
  created_at: string;
  updated_at: string;
}

/** Hosted customer checkout (Vibed POST /payments): the cardholder pays USDC on Solana. */
export interface PaymentCheckout {
  id: string;
  status: string;
  purpose: string | null;
  amount_usd: number;
  price_usd?: number | null;
  fee_usd?: number | null;
  pay_amount?: number | null;
  pay_currency?: string | null;
  pay_network?: string | null;
  pay_address?: string | null;
  checkout_url?: string | null;
  solana_pay_url?: string | null;
  expires_at?: string | null;
}

/** Response of live-mode POST /api/cards and POST /api/cards/[id]/topup. */
export interface CreatePaymentResponse {
  payment: PaymentCheckout;
  note: string;
}

/** GET /api/payments/[id]: status of a checkout the caller started. */
export interface PaymentStatusResponse {
  payment: PaymentCheckout & { received_usdc?: number | null; error?: string | null };
}

/** GET /api/config/mode: whether the server has a live API key configured. */
export interface ModeConfigResponse {
  liveAvailable: boolean;
}

export type FirewallVerdict = 'allow' | 'veto' | 'review';

export interface CardEvent {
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

export interface RevealDetails {
  number: string | null;
  cvv: string | null;
  expiry: string | null;
  billing_address: string | null;
  details_url: string | null;
  name: string | null;
}

export interface CardDetailResponse {
  card: VirtualCard;
  events: CardEvent[];
  reveal?: Partial<RevealDetails>;
  reveal_note?: string;
}

export interface CardListResponse {
  cards: VirtualCard[];
}

export interface CreateCardResponse {
  card: VirtualCard;
  charged_usd: number | null;
  api_balance_usd: number | null;
}

export interface CardCode {
  code: string;
  kind: string;
  received_at?: string;
}

export interface CardCodesResponse {
  codes?: CardCode[];
  wallet_code_status?: string;
  livemode?: boolean;
  sandbox_note?: string;
}

export interface VibedTopup {
  card_id?: string;
  amount_usd?: number;
  charged_usd?: number;
  status?: string;
  message?: string;
  balance_usd?: number;
  livemode?: boolean;
}

export interface TopupResponse {
  topup: VibedTopup;
  note: string | null;
  card: VirtualCard;
}

export interface WalletCodeResponse {
  id: string;
  status: string | null;
  wallet_link: string | null;
  note: string;
}

export interface FirewallCheck {
  id: string;
  label: string;
  triggered: boolean;
  hard: boolean;
  points: number;
  reason?: string;
}

export interface SandboxScenarioResult {
  scenario: string;
  request_id: string;
  firewall: {
    verdict: FirewallVerdict;
    /** Boolean mirror of the verdict: true exactly when verdict is allow. */
    approved: boolean;
    risk_score: number;
    reasons: string[];
    /** Most a follow-up request could still pass with (min of per-request cap and balance); null without a card. */
    remaining_cap_usd: number | null;
    checks: FirewallCheck[];
    llm_enriched: boolean;
  };
  transaction: {
    outcome: 'approved' | 'declined';
    card_id?: string;
    transaction?: {
      id?: string;
      description?: string;
      amount_usd?: number;
      currency?: string;
      type?: string;
      status?: string;
      decline_reason?: string | null;
      date?: string;
    };
    balance_usd?: number;
    livemode?: boolean;
  };
  card: VirtualCard;
}

export interface SandboxCardResponse {
  card: VirtualCard;
}

export interface EventCounts {
  total: number;
  vetoed: number;
  allowed: number;
  review: number;
  otp: number;
  transactions: number;
}

export interface EventListResponse {
  events: CardEvent[];
  counts: EventCounts;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    issues?: { path: string; message: string }[];
  };
}

export type SandboxScenario = 'legit' | 'scam_lookalike' | 'prompt_injection' | 'over_budget' | 'custom';
