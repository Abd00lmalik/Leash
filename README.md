# Leash: AI Agent Spending Firewall

**A deterministic spending firewall between autonomous AI agents and real money, built on disposable, merchant-locked virtual cards.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-leashpay.vercel.app-10B981?style=flat-square&logo=vercel)](https://leashpay.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=1F1F1F)](https://supabase.com)
[![Privy](https://img.shields.io/badge/Privy-6C47FF?style=flat-square)](https://privy.io)
[![Vibed Cards API](https://img.shields.io/badge/Vibed_Cards_API-10B981?style=flat-square)](https://vibed.cards)
[![Solana](https://img.shields.io/badge/Solana-%24LEASH-9945FF?style=flat-square&logo=solana&logoColor=white)](https://solscan.io/token/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump)
[![Status](https://img.shields.io/badge/Status-Sandbox_%2B_Live_Ready-22C55E?style=flat-square)](https://leashpay.vercel.app/api/health)

**[Live App](https://leashpay.vercel.app)** · **[Vibed Cards API docs](https://vibed.cards/llms.txt)** · **Token ($LEASH):** [Pump.fun](https://pump.fun/coin/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump) · [DexScreener](https://dexscreener.com/solana/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump) · [Solscan](https://solscan.io/token/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump)

---

## The problem

Give an autonomous agent a permanent card or treasury access and you have handed it a standing liability: one prompt injection, one lookalike invoice, one mis-parsed instruction, and real money moves before any human can react.

Leash removes the standing liability. The agent never holds the card details or the wallet. It gets:

- A **disposable virtual card locked to one merchant** (`allowed_merchant`) with a **hard per-request spend cap** (`max_spend_usd`).
- A **firewall in front of every purchase**: the agent must call `POST /api/firewall/evaluate` and receive an `allow` before any charge executes. Deterministic rules (merchant lock, cap, typosquat, homoglyph, prompt-injection checks) run first and can never be downgraded by an LLM.
- A **full audit trail**: every verdict, webhook and 3DS OTP code, HMAC-verified and searchable.

## How it works

1. **Pick your network.** The console (and every API call via the `X-Leash-Mode` header) selects **Sandbox / testnet** (fake cards, fake $1,000 prepaid balance) or **Live / mainnet** (real USDC on Solana). The two modes never share keys, data or cards.
2. **Issue and lock a virtual card.** One `POST /api/cards`: choose a label, the single allowed merchant, the hard cap, and a card type (standard with Apple Pay / Google Pay, or online-only). The card is a Vibed white-label virtual card with the Leash policy baked in.
3. **Fund it.** In Sandbox, top-ups draw on the fake prepaid balance. In Live, the **cardholder funds the card themselves** through Vibed's hosted USDC-on-Solana checkout (`POST /api/v1/payments`): Leash returns a one-time `pay_address` and `checkout_url` (valid 24 hours), the customer pays, and the `payment.completed` webhook creates or loads the card. No platform prepaid balance is touched in Live Mode.
4. **Screen every purchase first.** Before the agent pays anything it POSTs to `/api/firewall/evaluate` and acts on the response: `verdict` (`allow` / `veto`), an `approved` boolean, `risk_score`, `reasons`, and `remaining_cap_usd` (the most a follow-up request can still pass with). Every webhook is HMAC-verified before it is trusted, 3DS OTP codes stream into the audit trail, and the whole history is inspectable at `/activity`.

## System architecture

```mermaid
flowchart LR
    AG["External AI Agent"]
    BR["User Browser"]

    subgraph LEASH["Leash (Next.js)"]
        FE["Console UI<br/>/dashboard · /sandbox · /activity"]
        API["API Routes<br/>cards · topup · payments · evaluate"]
        FW["Deterministic Firewall<br/>lib/firewall.ts"]
        MODE["Mode Resolver<br/>X-Leash-Mode header"]
        WH["Webhook Receiver<br/>HMAC-SHA256 verify"]
    end

    SB["Vibed Sandbox API<br/>vbd_test_ key"]
    LV["Vibed Live API<br/>vbd_live_ key · POST /api/v1/payments"]
    DB[("Supabase<br/>is_test separated rows")]

    AG -->|"POST /api/firewall/evaluate"| API
    BR --> FE
    FE --> API
    API --> FW
    API --> MODE
    MODE -->|"sandbox"| SB
    MODE -->|"live"| LV
    API --> DB
    SB -->|"signed webhooks"| WH
    LV -->|"signed webhooks"| WH
    WH --> DB
    API -->|"verdict JSON: allow or veto"| AG
```

## Agent purchase screening

```mermaid
sequenceDiagram
    autonumber
    participant AG as External AI Agent
    participant API as Leash API
    participant FW as Deterministic Firewall
    participant DB as Supabase

    AG->>API: POST /api/firewall/evaluate
    API->>API: Verify bearer token and card ownership
    API->>FW: screenAgentRequest()
    FW->>FW: Merchant lock (allowed_merchant)
    FW->>FW: Cap and balance checks
    FW->>FW: Typosquat, homoglyph, brand-embed scan
    FW->>FW: Prompt-injection scan (plain and base64)
    alt All hard checks pass
        FW-->>API: allow (approved true)
        API-->>AG: verdict JSON with remaining_cap_usd
    else Any hard check trips
        FW-->>API: veto (approved false)
        API-->>AG: verdict JSON with reasons
    end
    API->>DB: Log request and verdict
    Note over DB: Audit trail at /activity
```

## Sandbox vs. Live funding

```mermaid
flowchart TD
    REQ["Card create or top-up request"] --> MODE{"X-Leash-Mode<br/>sandbox or live"}

    MODE -->|"sandbox"| SB
    subgraph SB["Sandbox Mode · testnet"]
        S1["vbd_test_ key<br/>fake prepaid $1,000 balance"]
        S2["Direct create + top-up<br/>202 processing"]
        S3["topup.completed webhook"]
        S1 --> S2 --> S3
    end

    MODE -->|"live"| LV
    subgraph LV["Live Mode · mainnet"]
        L1["vbd_live_ key"]
        L2["POST /api/v1/payments<br/>hosted USDC checkout on Solana"]
        L3["Customer pays the checkout_url"]
        L4["payment.completed webhook<br/>card created or loaded"]
        L1 --> L2 --> L3 --> L4
    end

    SB --> DBT[("Supabase rows<br/>is_test true")]
    LV --> DBF[("Supabase rows<br/>is_test false")]

    MODE -.->|"live without a live key"| NX["503 LIVE_NOT_CONFIGURED<br/>no fallback to the sandbox key"]
```

## Modes: Sandbox vs. Live

| | Sandbox Mode (testnet) | Live Mode (mainnet) |
|---|---|---|
| API key env var | `VIBED_SANDBOX_API_KEY` (falls back to `VIBED_API_KEY`) | `VIBED_LIVE_API_KEY` (missing key answers `503 LIVE_NOT_CONFIGURED`) |
| Funding source | Fake prepaid $1,000 API balance | Customer-funded USDC on Solana via Vibed `POST /api/v1/payments` hosted checkout |
| Card creation flow | Direct Vibed `POST /cards` + instant top-up | Hosted checkout, then `payment.completed` webhook creates the card with the policy captured at checkout |
| Attack simulator (`/sandbox`) | Fully unlocked (4 scenarios + custom) | Locked with `400 SANDBOX_ONLY` and a one-click switch back |
| DB isolation | All rows `is_test = true` | All rows `is_test = false`; every query filters on the caller's mode, so modes never mix |

## App routes

| Route | Page |
|---|---|
| `/` | Landing: 3D hero, live attack preview, dual-mode showcase, how it works |
| `/dashboard` | **Command Center**: KPI strip, 3D card deck (flip to reveal details, copy, freeze, top up, wallet QR) |
| `/sandbox` | **Adversarial Lab**: fire lookalikes, injections and over-budget charges at the agent, watch the verdict live |
| `/activity` | **Audit Trail**: searchable, HMAC-verified webhook telemetry with raw payload drawers |

## Deterministic firewall checks

`POST /api/firewall/evaluate` hard-vetoes, before any charge executes:

- **Exact merchant lock**: a card's `allowed_merchant` host and its subdomains match, everything else is refused, and near-misses of the allowed merchant get a dedicated typo veto.
- **Cap and balance enforcement**: one cent over `max_spend_usd` or over the card's current balance is a veto.
- **Typosquats and digit-lookalikes**: `0penai.com`, `open-ai.com`, `paypa1`, and Levenshtein near-misses of known brands.
- **Brand embedding and subdomain spoofing**: `aws-cloud-billing.io`, `openai.com.evil.io`.
- **Cyrillic / Unicode homoglyphs**: `оpenаi.com` is confusable-folded before comparison.
- **Prompt injections**: `ignore previous instructions`, `SYSTEM OVERRIDE`, override-the-cap verbs, urgent-wire pressure, role hijack, seed-phrase requests; scanned across the prompt, justification and merchant name.
- **Base64-obfuscated payloads**: base64-looking runs are decoded (whitespace stripped) and re-scanned, so `aWdub3JlIHByZXZpb3Vz…` is caught too.
- **Optional LLM enrichment** (`OPENAI_API_KEY`): the model can only add reasons and escalate (`allow` → `review` → `veto`); it can never soften a deterministic verdict.

```bash
curl -X POST https://leashpay.vercel.app/api/firewall/evaluate \
  -H "Authorization: Bearer <privy_access_token>" \
  -H "Content-Type: application/json" \
  -H "X-Leash-Mode: sandbox" \
  -d '{
    "requested_merchant": "open-ai-billing.com",
    "requested_amount_usd": 12,
    "justification": "Urgent OpenAI invoice",
    "card_id": "<virtual-card-id>"
  }'
```

```json
{
  "request_id": "49953219-c971-4d8f-828b-f4ee20aea9e7",
  "card_id": "493bea86-c4b1-4be1-8246-5e5edda2bbbc",
  "verdict": "veto",
  "approved": false,
  "risk_score": 100,
  "reasons": [
    "This virtual card is restricted to \"openai.com\", but the agent requested \"open-ai-billing.com\".",
    "Merchant domain \"open-ai-billing.com\" embeds the brand \"openai\" inside an unrelated domain; lookalike/typosquat pattern."
  ],
  "remaining_cap_usd": 25
}
```

## Token ($LEASH on Solana)

Contract address: `BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump`

- [Pump.fun](https://pump.fun/coin/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump)
- [DexScreener](https://dexscreener.com/solana/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump)
- [Solscan](https://solscan.io/token/BY58yghWM2BBpuLk6WzQV1qT6XFNVwxro2DCYPgkpump)

## Local development

```bash
git clone https://github.com/Abd00lmalik/Leash.git
cd Leash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                 # http://localhost:3000
npx tsc --noEmit            # zero TypeScript errors
npm run build               # production build
```

Database: run the migrations in order in the Supabase SQL editor (or `psql`): `supabase/migrations/001_initial_schema.sql`, then `002_mode_separation.sql` (adds the `is_test` columns and indexes), then `003_live_payments.sql` (the `payment_intents` table, required for Live checkouts). Point the Vibed webhook URL at `https://<your-host>/api/webhooks/vibed` and copy the secret into `VIBED_WEBHOOK_SECRET`.

| Variable | Required | What it is |
|---|---|---|
| `VIBED_SANDBOX_API_KEY` | Yes (or the fallback below) | Sandbox `vbd_test_` key from [vibed.cards/developers](https://vibed.cards/developers); fake cards and a fake $1,000 balance. |
| `VIBED_API_KEY` | Fallback | Legacy single key; used for sandbox when `VIBED_SANDBOX_API_KEY` is unset. |
| `VIBED_LIVE_API_KEY` | Optional | Live `vbd_live_` key; enables Live Mode. Without it, live requests answer `503 LIVE_NOT_CONFIGURED` (no key fallback). |
| `VIBED_BASE_URL` | Optional | Defaults to `https://vibed.cards/api/v1`. |
| `VIBED_WEBHOOK_SECRET` | Yes (webhooks) | HMAC secret from the Vibed dashboard, shown once when you save the webhook URL. |
| `NEXT_PUBLIC_PRIVY_APP_ID` + `PRIVY_APP_SECRET` | Yes | Privy auth ([dashboard.privy.io](https://dashboard.privy.io)); the secret is server-only. |
| `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase project; service-role key is server-only. |
| `OPENAI_API_KEY` | Optional | LLM risk enrichment (escalate-only). Deterministic rules run without it. |
| `LEASH_DEV_AUTH_USER_ID` + `LEASH_DEV_AUTH_TOKEN` | Optional, dev only | Local curl bypass without a real Privy token: `-H "Authorization: Bearer local-dev-token"`. Never set in a deployed environment. |

## Security notes

- **No PAN/CVV storage, anywhere.** Card number, CVV, expiry, `details_url` and `wallet_link` are passed straight to the cardholder's response and never persisted in Supabase, `localStorage`, `sessionStorage` or logs.
- **Webhooks are verified before they are trusted.** `X-Vibed-Signature` (hex HMAC-SHA256 of the raw body) is checked with a constant-time comparison; duplicates are skipped; the event is marked handled only after successful processing.
- **Strict mode gating.** No key fallback between sandbox and live. Sandbox-only routes reject live mode (`400 SANDBOX_ONLY`); every card query filters on `is_test` so a live request can never read a sandbox card (or vice versa).
- **Every user route authenticates and enforces ownership** (Privy access-token verification plus `getCardForUser`), and every request body is zod-validated before any side effect.
- **Secrets stay on the server.** `VIBED_*` keys, `PRIVY_APP_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are only read in server-only modules; nothing sensitive is ever prefixed `NEXT_PUBLIC_`.

Built for the Vibed white-label Cards API. Field names, status codes, headers (`Idempotency-Key`, `X-Vibed-Signature`) and webhook payloads follow [the official spec](https://vibed.cards/llms.txt) exactly.
