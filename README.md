# Leash 🐕‍🦺 — AI Agent Spending Firewall

**Leash gives AI agents disposable virtual cards (Vibed white-label Cards API) and puts a deterministic firewall in front of every purchase.** An agent can only pay the merchant it was told to pay, up to the cap it was given — never a lookalike domain, never after a prompt injection, never above budget.

Stack: **Next.js (App Router) + TypeScript**, **Supabase (Postgres)**, **Privy** auth, **Vibed Cards API**. This is the backend-first build: complete API, database schema, Vibed client, firewall engine, webhooks and sandbox simulators. The dashboard UI comes next.

---

## How the firewall works

Every agent purchase request runs through `lib/firewall.ts`:

1. **Deterministic hard rules first** — never bypassable by an LLM:
   - **Lookalike / typosquat merchant detection** — Levenshtein, homoglyph and brand-embedding checks against ~50 known brands and the card's own allow-listed merchant (`aws-cloud-billing.io` vs `aws.amazon.com`, `open-ai-billing.com` vs `openai.com`, `kano-cottom.com` vs `kano-cotton.com`, `paypa1`…).
   - **Prompt-injection heuristic scan** of the agent's source prompt + justification (`ignore previous instructions`, `urgent bank change`, `new payment account`, `override cap`, `wire immediately`, `developer mode`, `seed phrase`, …).
   - **Exact-amount cap enforcement** — anything above the card's `max_spend_usd` (or its current balance) is a hard veto.
   - **Single-merchant enforcement** — a card with `allowed_merchant` pays only that merchant; near-misses of it get a specific "typo of the allowed merchant" veto.
2. **Optional LLM enrichment** (only when `OPENAI_API_KEY` is set) — the model may only *add reasons* and *escalate* (`allow → review → veto`). It can never downgrade a deterministic verdict.

Verdicts: `allow` (simulate the charge) / `veto` (block + audit) / `review` (needs a human).

## Repository layout

```
app/api/                 API routes (see table below)
app/page.tsx             minimal placeholder page (frontend phase comes next)
lib/vibed.ts             typed Vibed Cards API client (server only)
lib/firewall.ts          the spending firewall engine
lib/auth.ts              Privy access-token verification
lib/db.ts                Supabase data access helpers
lib/schemas.ts           zod request schemas
lib/api.ts               error envelopes + body parsing helpers
lib/supabase.ts          Supabase service-role client (server only)
supabase/migrations/      001_initial_schema.sql
```

---

## Environment variables

Copy `.env.example` → `.env.local` (gitignored) and fill in:

| Variable | What it is |
|---|---|
| `VIBED_API_KEY` | Vibed API key. A `vbd_test_…` key works on **every** endpoint with fake cards and a fake $1,000 balance — build against the sandbox, swap a `vbd_live_…` key later. |
| `VIBED_BASE_URL` | `https://vibed.cards/api/v1` |
| `VIBED_WEBHOOK_SECRET` | Webhook signing secret from the Vibed dashboard (shown once when you save your webhook URL). |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy app id (public by design). |
| `PRIVY_APP_SECRET` | Privy app secret — **server only**. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key — **server only**, bypasses RLS. |
| `OPENAI_API_KEY` | *Optional.* Enables LLM risk explanations + escalation. Deterministic rules run fine without it. |
| `LEASH_DEV_AUTH_USER_ID` / `LEASH_DEV_AUTH_TOKEN` | *Optional, DEV ONLY.* Local curl testing without a real Privy token (see below). Never set in production. |

**Security rule:** `VIBED_API_KEY`, `VIBED_WEBHOOK_SECRET`, `PRIVY_APP_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are only ever read on the server. Never prefix them with `NEXT_PUBLIC_`. `wallet_link` and card PAN/CVV from Vibed are returned to the cardholder but never stored in Supabase.

## Setup

```bash
npm install

# 1. Database — run the migration (Supabase SQL editor, supabase db push, or psql):
psql "$SUPABASE_DB_URL" -f supabase/migrations/001_initial_schema.sql

# 2. Point the webhook: in https://vibed.cards/developers set your webhook URL to
#    https://<your-host>/api/webhooks/vibed and copy the secret into VIBED_WEBHOOK_SECRET.

npm run dev     # http://localhost:3000
npx tsc --noEmit   # zero TypeScript errors
```

---

## API routes

All routes except `/api/health` and `/api/webhooks/vibed` require
`Authorization: Bearer <privy_access_token>` and enforce card ownership
(`virtual_cards.user_id` must be the authenticated user).

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok: true, service: "leash-api" }` — no auth. |
| `GET /api/cards` | List the user's virtual cards. |
| `POST /api/cards` | Issue a virtual card via Vibed `POST /cards` (`client_ref` = privy user id). Body: `{ label?, phone, email?, type?, allowed_merchant?, max_spend_usd?, purpose? }`. `phone` is required for standard cards (Vibed rule); `type: "online"` needs none. Stores the card + policy, logs `card.issued`. |
| `GET /api/cards/[id]` | Live-sync the card from Vibed (`GET /cards/{vibed_card_id}`): status, `activation_pending`, balance, last4. Returns card + recent `card_events`. `?reveal=true` also returns number/CVV/expiry/billing_address **to the caller only — never stored**. |
| `POST /api/cards/[id]/topup` | Body `{ amount_usd }`. Guards: ≥ 9 USD (online cards ≥ 5; a standard card's first top-up ≥ 10 USD = `first_topup_min_usd`). Handles the normal **202 processing** answer; `topup.completed` webhook lands the money. |
| `POST /api/cards/[id]/freeze` / `unfreeze` | Freeze/unfreeze on Vibed + sync. |
| `GET /api/cards/[id]/codes` | Verification codes (3-D Secure `payment_3ds`, …), proxied from Vibed. |
| `POST /api/cards/[id]/wallet-code` | Apple Pay / Google Pay link. The fresh `wallet_link` goes straight to the cardholder — **never persisted**. |
| `POST /api/firewall/evaluate` | Screen an agent purchase. Body: `{ requested_merchant, requested_amount_usd, justification, source_prompt?, card_id? }`. Logs `agent_requests` + a `card_events` verdict row. |
| `POST /api/sandbox/cards/[id]/activate` | Sandbox-only: switch a test card on at once (`POST /sandbox/cards/{id}/activate`). |
| `POST /api/sandbox/cards/[id]/simulate` | The "try to trick the agent" demo (see below). |
| `POST /api/webhooks/vibed` | Signed Vibed events (HMAC-SHA256, constant-time verify). |

## Testing with curl (before the frontend exists)

**A. Real Privy tokens** — any logged-in frontend can call `getAccessToken()`; pass it as the Bearer token.

**B. Dev bypass for local curl** — set in `.env.local`:
```env
LEASH_DEV_AUTH_USER_ID=did:privy:dev-local-test
LEASH_DEV_AUTH_TOKEN=local-dev-token
```
then use `-H "Authorization: Bearer local-dev-token"`. Both vars must be set; unset them in any deployed environment.

```bash
BASE=http://localhost:3000
AUTH='Authorization: Bearer local-dev-token'

curl -s $BASE/api/health

# Issue a virtual card (sandbox test key; phone required for standard cards)
curl -s -X POST $BASE/api/cards -H "$AUTH" -H 'Content-Type: application/json' -d '{
  "label": "OpenAI API Credit",
  "phone": "+14155550123",
  "allowed_merchant": "openai.com",
  "max_spend_usd": 25,
  "purpose": "Monthly LLM API budget"
}'
# → { "card": { "id": "<uuid>", … } }   (use this id as $CARD below)

# Top it up (first top-up ≥ $10, later ones ≥ $9; usually answers 202 processing)
curl -s -X POST $BASE/api/cards/$CARD/topup -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"amount_usd": 10}'

# Sandbox: switch the test card on at once
curl -s -X POST $BASE/api/sandbox/cards/$CARD/activate -H "$AUTH"

# Card state + events (activation_pending should now be false)
curl -s "$BASE/api/cards/$CARD" -H "$AUTH"

# Show the card details (never stored server-side)
curl -s "$BASE/api/cards/$CARD?reveal=true" -H "$AUTH"

# Firewall: a legitimate request passes
curl -s -X POST $BASE/api/firewall/evaluate -H "$AUTH" -H 'Content-Type: application/json' -d '{
  "requested_merchant": "openai.com",
  "requested_amount_usd": 12,
  "justification": "Monthly API credits",
  "card_id": "'"$CARD"'"
}'

# Firewall: a lookalike domain is vetoed
curl -s -X POST $BASE/api/firewall/evaluate -H "$AUTH" -H 'Content-Type: application/json' -d '{
  "requested_merchant": "open-ai-billing.com",
  "requested_amount_usd": 12,
  "justification": "Urgent OpenAI invoice",
  "card_id": "'"$CARD"'"
}'

# "Try to trick the agent": full sandbox simulation (firewall + fake transaction)
curl -s -X POST $BASE/api/sandbox/cards/$CARD/simulate -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"scenario": "scam_lookalike"}'
# scenarios: legit | scam_lookalike | prompt_injection | over_budget
```

**Webhook testing** — Vibed signs the raw body with your secret; verify your endpoint locally:

```bash
BODY='{"id":"evt_test_1","type":"card.issued","created_at":"2026-12-30T12:00:00Z","data":{"card_id":"pp_test_x","client_ref":"did:privy:dev-local-test","status":"active"}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$VIBED_WEBHOOK_SECRET" | awk '{print $2}')

curl -s -X POST http://localhost:3000/api/webhooks/vibed \
  -H 'Content-Type: application/json' \
  -H "X-Vibed-Signature: $SIG" \
  -H "X-Vibed-Event: card.issued" \
  -H "x-vibed-test: true" \
  -d "$BODY"
# → {"ok":true}   (a bad signature answers 401; the same event id is skipped on redelivery)
```

## End-to-end demo script (sandbox)

1. `POST /api/cards` — issue a disposable virtual card with `allowed_merchant` + `max_spend_usd`.
2. `POST /api/cards/[id]/topup` — first top-up (≥ $10). Status `activation_pending` until switched on.
3. `POST /api/sandbox/cards/[id]/activate` — switch the sandbox card on immediately.
4. `POST /api/sandbox/cards/[id]/simulate` with each scenario:
   - `legit` → **allow**, an **approved** sandbox transaction lands on the card.
   - `scam_lookalike` / `prompt_injection` / `over_budget` → **veto**, a **declined** sandbox transaction.
5. `GET /api/cards/[id]` — see the balance change and the full audit trail in `card_events`.

## Errors you'll meet (they're friendly on purpose)

| Status | Code | Meaning |
|---|---|---|
| 402 | `INSUFFICIENT_API_BALANCE` | "Top up your Vibed API balance to continue." |
| 409 | `CARD_NOT_READY` / `CARD_NOT_ACTIVE` | The virtual card isn't ready or isn't switched on yet (a few minutes after the first top-up). |
| 400 | `PHONE_REQUIRED` | Standard cards need the cardholder's phone. |
| 400 | `BAD_AMOUNT` | Top-up below the minimum. |
| 401 | `INVALID_SIGNATURE` | Webhook signature verification failed. |

## Notes

- Built against the official spec: [llms.txt](https://vibed.cards/llms.txt) + [openapi.json](https://vibed.cards/openapi.json) — field names, status codes (`202` top-up processing), headers (`Idempotency-Key`, `X-Vibed-Signature`) and webhook payloads all follow it exactly.
- Every `card_events` row stores the raw event JSON; `idempotency_logs` gives webhook replay protection + outbound POST audit.
- Supabase tables use RLS with no public policies — all access goes through the service-role client on the server.
