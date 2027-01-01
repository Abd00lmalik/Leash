-- ============================================================================
-- Leash: live-mode customer payments (POST /api/v1/payments) support.
--
-- Purpose: in Live Mode the CARDHOLDER pays for card issuance and top-ups
-- themselves through Vibed's hosted USDC-on-Solana checkout, instead of the
-- platform's prepaid API balance being charged. A payment intent row links
-- the Vibed payment id to the Leash user and the firewall policy chosen at
-- checkout time, so the payment.completed webhook can create the card with
-- the right policy and is_test = false.
--
-- Additive only: no existing table changes. Run in the Supabase SQL editor.
-- ============================================================================

create table if not exists public.payment_intents (
  id                uuid primary key default gen_random_uuid(),
  -- Vibed payment id (unique: one intent per hosted checkout).
  vibed_payment_id  text not null unique,
  user_id           uuid not null references public.users (id) on delete cascade,
  -- 'issuance' = a new card paid at checkout; 'topup' = loading an existing card.
  kind              text not null check (kind in ('issuance', 'topup')),
  -- Local virtual_cards row being loaded (topup intents).
  card_id           uuid references public.virtual_cards (id) on delete set null,
  -- Card policy captured at checkout, applied when the card is created.
  card_type         text,
  label             text,
  allowed_merchant  text,
  max_spend_usd     numeric(12,2),
  card_purpose      text,
  amount_usd        numeric(12,2) not null,
  -- waiting -> completed | failed | expired | underpaid (from payment.* webhooks).
  status            text not null default 'waiting',
  -- Live-mode flow only; kept for symmetry with the other mode-stamped tables.
  is_test           boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists payment_intents_user_idx
  on public.payment_intents (user_id, created_at desc);
create index if not exists payment_intents_status_idx
  on public.payment_intents (status, created_at desc);

-- Same posture as every other table: service-role access only.
alter table public.payment_intents enable row level security;
