-- ============================================================================
-- Leash — AI Agent Spending Firewall (Vibed white-label Cards API)
-- Initial schema. Run with the Supabase SQL editor, `supabase db push`, or:
--   psql "$SUPABASE_DB_URL" -f supabase/migrations/001_initial_schema.sql
-- The app talks to Supabase ONLY with the service-role key (server side), so
-- Row Level Security is enabled on every table with no public policies.
-- ============================================================================

create extension if not exists pgcrypto; -- gen_random_uuid()

-- ----------------------------------------------------------------------------
-- users: one row per authenticated Privy user.
-- privy_user_id is the Privy DID (did:privy:...) and doubles as Vibed's
-- `client_ref`, which groups cards and money per customer.
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  privy_user_id text not null unique,
  email         text,
  wallet_address text,
  created_at    timestamptz not null default now()
);
create index if not exists users_privy_user_id_idx on public.users (privy_user_id);

-- ----------------------------------------------------------------------------
-- virtual_cards: Leash-owned metadata for each Vibed virtual card.
-- `status` mirrors Vibed card lifecycle:
--   pending -> activation_pending -> active -> frozen -> closed / failed
-- ----------------------------------------------------------------------------
create table if not exists public.virtual_cards (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.users (id) on delete cascade,
  vibed_card_id      text not null unique,
  client_ref         text not null,
  label              text,
  last4              text,
  status             text not null default 'pending',
  activation_pending boolean not null default true,
  balance_usd        numeric(12,2) not null default 0,
  allowed_merchant   text,
  max_spend_usd      numeric(12,2),
  purpose            text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists virtual_cards_user_id_idx on public.virtual_cards (user_id);
create index if not exists virtual_cards_status_idx on public.virtual_cards (status);
create index if not exists virtual_cards_vibed_card_id_idx on public.virtual_cards (vibed_card_id);

-- ----------------------------------------------------------------------------
-- agent_requests: every purchase request the firewall screened.
-- firewall_verdict: allow | veto | review
-- risk_reasons: JSON array of human-readable trigger strings.
-- ----------------------------------------------------------------------------
create table if not exists public.agent_requests (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.users (id) on delete cascade,
  card_id              uuid references public.virtual_cards (id) on delete set null,
  requested_merchant   text not null,
  requested_amount_usd numeric(12,2) not null,
  justification        text not null,
  source_prompt        text,
  firewall_verdict     text not null check (firewall_verdict in ('allow', 'veto', 'review')),
  risk_score           integer not null default 0 check (risk_score between 0 and 100),
  risk_reasons         jsonb not null default '[]'::jsonb,
  created_at           timestamptz not null default now()
);
create index if not exists agent_requests_user_id_idx on public.agent_requests (user_id, created_at desc);
create index if not exists agent_requests_card_id_idx on public.agent_requests (card_id, created_at desc);
create index if not exists agent_requests_verdict_idx on public.agent_requests (firewall_verdict);

-- ----------------------------------------------------------------------------
-- card_events: append-only audit trail — Vibed webhooks, firewall verdicts,
-- sandbox simulations and lifecycle actions. `raw_payload` keeps the exact
-- event JSON. Sensitive values (PAN / CVV / wallet_link) are never stored.
-- ----------------------------------------------------------------------------
create table if not exists public.card_events (
  id             uuid primary key default gen_random_uuid(),
  card_id        uuid references public.virtual_cards (id) on delete cascade,
  vibed_card_id  text,
  event_type     text not null,
  status         text,
  merchant       text,
  amount_usd     numeric(12,2),
  otp_code       text,
  raw_payload    jsonb,
  is_test        boolean not null default true,
  created_at     timestamptz not null default now()
);
create index if not exists card_events_card_id_idx on public.card_events (card_id, created_at desc);
create index if not exists card_events_vibed_card_id_idx on public.card_events (vibed_card_id);
create index if not exists card_events_type_idx on public.card_events (event_type, created_at desc);

-- ----------------------------------------------------------------------------
-- idempotency_logs: replay protection. Keyed by Vibed webhook event id and by
-- outbound Vibed POST Idempotency-Key values.
-- ----------------------------------------------------------------------------
create table if not exists public.idempotency_logs (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  endpoint   text not null,
  created_at timestamptz not null default now()
);
create index if not exists idempotency_logs_endpoint_idx on public.idempotency_logs (endpoint, created_at desc);

-- ----------------------------------------------------------------------------
-- Row Level Security: no client-side access. The service-role key (server only)
-- bypasses RLS; the anon key gets nothing.
-- ----------------------------------------------------------------------------
alter table public.users          enable row level security;
alter table public.virtual_cards  enable row level security;
alter table public.agent_requests enable row level security;
alter table public.card_events    enable row level security;
alter table public.idempotency_logs enable row level security;
