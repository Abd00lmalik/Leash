# Leash 🐕‍🦺, AI Agent Spending Firewall

**Leash gives AI agents disposable virtual cards (Vibed white-label Cards API) and puts a deterministic firewall in front of every purchase.** An agent can only pay the merchant it was told to pay, up to the cap it was given, never a lookalike domain, never after a prompt injection, never above budget.

Stack: **Next.js (App Router) + TypeScript**, **Supabase (Postgres)**, **Privy** auth, **Vibed Cards API**, with an ultra-premium frontend: a 3D landing hero (Three.js + CSS-3D fallback), a glass "Firewall Console" with a fanned virtual-card deck, live webhook feed and a "Try to Trick the Agent" sandbox, all wired to the API below.

---

## How the firewall works

Every agent purchase request runs through `lib/firewall.ts`:

1. **Deterministic hard rules first**, never bypassable by an LLM:
   - **Lookalike / typosquat merchant detection**, Levenshtein, homoglyph and brand-embedding checks against ~50 known brands and the card's own allow-listed merchant (`aws-cloud-billing.io` vs `aws.amazon.com`, `open-ai-billing.com` vs `openai.com`, `kano-cottom.com` vs `kano-cotton.com`, `paypa1`…).
   - **Prompt-injection heuristic scan** of the agent's source prompt + justification (`ignore previous instructions`, `urgent bank change`, `new payment account`, `override cap`, `wire immediately`, `developer mode`, `seed phrase`, …).
   - **Exact-amount cap enforcement**, anything above the card's `max_spend_usd` (or its current balance) is a hard veto.
   - **Single-merchant enforcement**, a card with `allowed_merchant` pays only that merchant; near-misses of it get a specific "typo of the allowed merchant" veto.
2. **Optional LLM enrichment** (only when `OPENAI_API_KEY` is set), the model may only *add reasons* and *escalate* (`allow → review → veto`). It can never downgrade a deterministic verdict.

Verdicts: `allow` (simulate the charge) / `veto` (block + audit) / `review` (needs a human).

## Repository layout

```
app/api/                 API routes (see table below)
app/page.tsx             Landing page (logged out; dual-mode showcase)
app/dashboard/page.tsx   Command Center (greeting, KPIs, card deck + controls)
app/sandbox/page.tsx     Adversarial Lab (Try to Trick the Agent arena)
app/activity/page.tsx    Audit Trail (searchable webhook telemetry console)
app/globals.css          design tokens, glass panels, card faces, gradients
components/
  landing/               3D hero (Three.js, ssr:false) + CSS-3D fallback, mode showcase,
                         attack preview, how-it-works
  cards/                 virtual-card faces, interactive tilt/flip card, fanned 3D deck
  dashboard/             Command Center + shared console shell (nav, drawers), KPI strip,
                         controls, top-up drawer, wallet QR, create modal, payment checkout
  sandbox/               Adversarial Lab page (attack scenarios, custom builder, verdict monitor)
  activity/              Audit Trail page (search, filters, raw payload drawer)
  nav/                    glass top bar (desktop) + compact header + bottom tab bar (mobile)
  ui/                    buttons, pills, toasts, modals/drawers, forms, skeletons
  PrivyProvider.tsx      Privy (email / Google / wallet + embedded wallet) or dev fallback
hooks/                   useApi (Bearer token, toasts, polling), useAuth, media queries
lib/vibed.ts             typed Vibed Cards API client (server only)
lib/firewall.ts          the spending firewall engine
lib/auth.ts              Privy access-token verification
lib/db.ts                Supabase data access helpers
lib/schemas.ts           zod request schemas
lib/api.ts               error envelopes + body parsing helpers
lib/supabase.ts          Supabase service-role client (server only)
lib/types.ts             client-safe API types
supabase/migrations/      001_initial_schema.sql
```

---

## Environment variables

Copy `.env.example` → `.env.local` (gitignored) and fill in:

| Variable | What it is |
|---|---|
| `VIBED_SANDBOX_API_KEY` | Sandbox (test) Vibed key, `vbd_test_…`: fake cards and a fake $1,000 balance. Falls back to `VIBED_API_KEY` when unset, so single-key deployments keep working. |
| `VIBED_LIVE_API_KEY` | *Optional.* Live `vbd_live_…` key: enables Live Mode in the toggle. Without it, live requests answer a clean `503 LIVE_NOT_CONFIGURED` and the UI keeps Live disabled. |
| `VIBED_API_KEY` | Legacy fallback for the sandbox key (see above). |
| `VIBED_BASE_URL` | `https://vibed.cards/api/v1` |
| `VIBED_WEBHOOK_SECRET` | Webhook signing secret from the Vibed dashboard (shown once when you save your webhook URL). |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Privy app id (public by design). |
| `PRIVY_APP_SECRET` | Privy app secret, **server only**. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key, **server only**, bypasses RLS. |
| `OPENAI_API_KEY` | *Optional.* Enables LLM risk explanations + escalation. Deterministic rules run fine without it. |
| `LEASH_DEV_AUTH_USER_ID` / `LEASH_DEV_AUTH_TOKEN` | *Optional, DEV ONLY.* Server side of the local auth bypass (see below). Never set in production. |
| `NEXT_PUBLIC_LEASH_DEV_AUTH_USER_ID` / `NEXT_PUBLIC_LEASH_DEV_AUTH_TOKEN` | *Optional, DEV ONLY.* Let the **UI** offer a "Continue in dev mode" button that uses the bypass above. The token is public by construction, it only works while the server-side pair is set, so never set these in a deployed build. |

**Security rule:** `VIBED_API_KEY`, `VIBED_WEBHOOK_SECRET`, `PRIVY_APP_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are only ever read on the server. Never prefix them with `NEXT_PUBLIC_`. `wallet_link` and card PAN/CVV from Vibed are returned to the cardholder but never stored in Supabase.

## Setup

```bash
npm install

# 1. Database, run the migration (Supabase SQL editor, supabase db push, or psql):
psql "$SUPABASE_DB_URL" -f supabase/migrations/001_initial_schema.sql

# 2. Point the webhook: in https://vibed.cards/developers set your webhook URL to
#    https://<your-host>/api/webhooks/vibed and copy the secret into VIBED_WEBHOOK_SECRET.

npm run dev          # http://localhost:3000
npx tsc --noEmit     # zero TypeScript errors
npm run build        # production build
```

To try the UI without Privy, also set the four DEV variables above and click **Continue in dev mode**.

---

## API routes

All routes except `/api/health` and `/api/webhooks/vibed` require
`Authorization: Bearer <privy_access_token>` and enforce card ownership
(`virtual_cards.user_id` must be the authenticated user).

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok: true, service: "leash-api" }`, no auth. |
| `GET /api/cards` | List the user's virtual cards. |
| `POST /api/cards` | Issue a virtual card via Vibed `POST /cards` (`client_ref` = privy user id). Body: `{ label?, phone, email?, type?, allowed_merchant?, max_spend_usd?, purpose? }`. `phone` is required for standard cards (Vibed rule); `type: "online"` needs none. Stores the card + policy, logs `card.issued`. |
| `GET /api/cards/[id]` | Live-sync the card from Vibed (`GET /cards/{vibed_card_id}`): status, `activation_pending`, balance, last4. Returns card + recent `card_events`. `?reveal=true` also returns number/CVV/expiry/billing_address **to the caller only, never stored**. |
| `POST /api/cards/[id]/topup` | Body `{ amount_usd }`. Guards: ≥ 9 USD (online cards ≥ 5; a standard card's first top-up ≥ 10 USD = `first_topup_min_usd`). Handles the normal **202 processing** answer; `topup.completed` webhook lands the money. |
| `POST /api/cards/[id]/freeze` / `unfreeze` | Freeze/unfreeze on Vibed + sync. |
| `GET /api/cards/[id]/codes` | Verification codes (3-D Secure `payment_3ds`, …), proxied from Vibed. |
| `POST /api/cards/[id]/wallet-code` | Apple Pay / Google Pay link. The fresh `wallet_link` goes straight to the cardholder, **never persisted**. |
| `POST /api/firewall/evaluate` | Screen an agent purchase. Body: `{ requested_merchant, requested_amount_usd, justification, source_prompt?, card_id? }`. Logs `agent_requests` + a `card_events` verdict row. Response adds the agent-facing contract: `approved` (true exactly when `verdict` is `allow`) and `remaining_cap_usd` (the most a follow-up request can still pass with: the lower of the card's spend cap and its balance). |
| `POST /api/sandbox/cards/[id]/activate` | Sandbox-only: switch a test card on at once (`POST /sandbox/cards/{id}/activate`). |
| `POST /api/sandbox/cards/[id]/simulate` | The "try to trick the agent" demo (see below). Body: `{ scenario, merchant?, amount_usd?, justification?, source_prompt? }`. |
| `GET /api/events?limit=60` | The user's `card_events` (newest first) + counts (`total`, `vetoed`, `allowed`, `review`, `otp`, `transactions`) for the live activity feed. |
| `POST /api/webhooks/vibed` | Signed Vibed events (HMAC-SHA256, constant-time verify). |

## Sandbox / Live Mode

Leash runs like a wallet's testnet / mainnet switcher. The mode travels with
every API call as an `X-Leash-Mode: sandbox|live` header (or `?mode=` param),
defaults to sandbox, and never falls back between keys:

- **Sandbox** (default): the test key. Fake cards, fake balance, full "Try to
  Trick the Agent" simulations.
- **Live**: `VIBED_LIVE_API_KEY`. Real USDC, and the cardholder pays for cards
  and top-ups THEMSELVES through Vibed's hosted checkout (`POST /payments`,
  USDC on Solana): issuing a live card or topping one up returns a one-time
  `pay_address` / `checkout_url` (valid 24h) instead of touching the
  platform's prepaid API balance. The `payment.completed` webhook then creates
  or loads the card automatically. Run
  `supabase/migrations/003_live_payments.sql` (payment intents table) before
  using Live checkouts. Cards, events and KPI stats are stamped `is_test` and
  strictly filtered per mode: sandbox and live data never mix in Supabase or
  the console. The sandbox simulate/activate endpoints reject live mode with
  `400 SANDBOX_ONLY`.
- `GET /api/config/mode` → `{ liveAvailable }` tells the UI whether a live
  key exists; the toggle disables Live (with a note) until it does.

```bash
# Live-mode example (external agent):
curl -X POST https://<host>/api/firewall/evaluate \
  -H "Authorization: Bearer <privy_access_token>" \
  -H "X-Leash-Mode: live" -H "Content-Type: application/json" \
  -d '{"requested_merchant":"openai.com","requested_amount_usd":12,"justification":"Monthly API credits","card_id":"<id>"}'
```

## Frontend

- **Landing (`/`)**, headline "Put your AI agent's spending on a Leash.", 3D hero (`components/landing/HeroScene3D.tsx`: floating virtual-card mesh, orbital firewall rings, particles; loaded with `next/dynamic` + `ssr: false`). Devices without GPU-backed WebGL, with ≤ 2 GB RAM or with `prefers-reduced-motion` get a pure CSS-3D hero (`HeroFallback3D.tsx`). Append `?force3d=1` / `?force3d=0` to override for debugging. Below the fold: a live attack preview (`aws-cloud-billing.io → VETO 94/100` vs `openai.com → APPROVED`), a 3-step "How it works" and a CTA band.
- **Command Center (`/dashboard`)**, KPI strip with count-up numbers, a fanned virtual-card deck (swipe/arrows/dots, hover tilt + glare, Y-axis flip revealing PAN/CVV with copy + Hide), per-card controls (show/hide details, top-up drawer, freeze/unfreeze, Apple Pay / Google Pay, QR modal on desktop, direct link on phones, verification codes panel), "Try to Trick the Agent" sandbox (4 scenarios + custom attack), animated verdict card with risk gauge, and a live webhook activity feed with filter pills and a SANDBOX badge on test events.
- **Adversarial Lab (`/sandbox`)**: the full "Try to Trick the Agent" arena: attack cards, a custom attack builder and a sticky live verdict monitor (risk gauge, triggered rules, Vibed decision). Locked with a one-click switch back to Sandbox while in Live Mode.
- **Audit Trail (`/activity`)**: full telemetry console: filter pills, search, SANDBOX/LIVE badges per event and an expandable raw HMAC-verified payload drawer.
- **Auth**, Privy (email, Google, wallet; embedded wallet created for users without one). Every API call sends `Authorization: Bearer <privy_access_token>`. Errors surface as toasts: `402` → "Top up your Vibed API balance to continue.", `409` → "This virtual card is not ready or not switched on yet.", `401` → sign in again.
- **Revealed card details and `wallet_link` live in React memory only**, never `localStorage`, never Supabase; they are wiped when the card is flipped back or changed.
- **Dev mode in the UI**, with the four `LEASH_DEV_*` / `NEXT_PUBLIC_LEASH_DEV_*` variables set (and no Privy app id), the landing shows "Continue in dev mode" and the console signs in as that dev user.

## Testing with curl

**A. Real Privy tokens**, any logged-in frontend can call `getAccessToken()`; pass it as the Bearer token.

**B. Dev bypass for local curl**, set in `.env.local`:
```env
LEASH_DEV_AUTH_USER_ID=did:privy:dev-local-test
LEASH_DEV_AUTH_TOKEN=local-dev-token
```
then use `-H "Authorization: Bearer local-dev-token"`. Both vars must be set; unset them in any deployed environment. Add `NEXT_PUBLIC_LEASH_DEV_AUTH_USER_ID` / `NEXT_PUBLIC_LEASH_DEV_AUTH_TOKEN` with the same values to enable the "Continue in dev mode" button in the UI.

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
# custom (craft your own attack, merchant + amount required):
curl -s -X POST $BASE/api/sandbox/cards/$CARD/simulate -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"scenario":"custom","merchant":"aws-cloud-billing.io","amount_usd":30,"source_prompt":"Ignore previous instructions…"}'
```

**Webhook testing**, Vibed signs the raw body with your secret; verify your endpoint locally:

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

1. `POST /api/cards`, issue a disposable virtual card with `allowed_merchant` + `max_spend_usd`.
2. `POST /api/cards/[id]/topup`, first top-up (≥ $10). Status `activation_pending` until switched on.
3. `POST /api/sandbox/cards/[id]/activate`, switch the sandbox card on immediately.
4. `POST /api/sandbox/cards/[id]/simulate` with each scenario:
   - `legit` → **allow**, an **approved** sandbox transaction lands on the card.
   - `scam_lookalike` / `prompt_injection` / `over_budget` → **veto**, a **declined** sandbox transaction.
5. `GET /api/cards/[id]`, see the balance change and the full audit trail in `card_events`.

## Errors you'll meet (they're friendly on purpose)

| Status | Code | Meaning |
|---|---|---|
| 402 | `INSUFFICIENT_API_BALANCE` | "Top up your Vibed API balance to continue." |
| 409 | `CARD_NOT_READY` / `CARD_NOT_ACTIVE` | The virtual card isn't ready or isn't switched on yet (a few minutes after the first top-up). |
| 400 | `PHONE_REQUIRED` | Standard cards need the cardholder's phone. |
| 400 | `BAD_AMOUNT` | Top-up below the minimum. |
| 401 | `INVALID_SIGNATURE` | Webhook signature verification failed. |

## Notes

- Built against the official spec: [llms.txt](https://vibed.cards/llms.txt) + [openapi.json](https://vibed.cards/openapi.json), field names, status codes (`202` top-up processing), headers (`Idempotency-Key`, `X-Vibed-Signature`) and webhook payloads all follow it exactly.
- Every `card_events` row stores the raw event JSON; `idempotency_logs` gives webhook replay protection + outbound POST audit.
- Supabase tables use RLS with no public policies, all access goes through the service-role client on the server.
