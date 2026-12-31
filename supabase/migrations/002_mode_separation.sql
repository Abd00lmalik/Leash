-- ============================================================================
-- Leash — sandbox/live mode separation groundwork.
--
-- Purpose: prepare the schema so a future Sandbox/Live toggle can filter
-- cards, events and requests by mode and test data never mixes with live
-- data. Run when told (Supabase SQL editor or psql). Additive only: existing
-- rows and queries are untouched; code starts stamping these columns when
-- the toggle ships.
--
-- Convention:
--   is_test = true  → created against a vbd_test_ key (sandbox money)
--   is_test = false → created against a vbd_live_ key (real money)
-- card_events already has is_test; this brings virtual_cards and
-- agent_requests to parity.
-- ============================================================================

-- virtual_cards: mark each card with the mode it was issued in.
alter table public.virtual_cards
  add column if not exists is_test boolean not null default true;

-- agent_requests: same flag for every screened purchase request.
alter table public.agent_requests
  add column if not exists is_test boolean not null default true;

-- Backfill: every card issued so far came from a vbd_test_ sandbox key
-- (Vibed test card ids: pp_test_*, card_test_*), so all existing rows are
-- correctly is_test = true. No-op today; the explicit statement documents
-- intent and keeps future live rows from inheriting the default silently.
update public.virtual_cards set is_test = true
  where vibed_card_id like 'pp_test_%' or vibed_card_id like 'card_test_%';

-- Indexes the toggle's filtered queries will use (cards by mode per user,
-- events by mode, requests by mode).
create index if not exists virtual_cards_user_mode_idx
  on public.virtual_cards (user_id, is_test);
create index if not exists agent_requests_mode_idx
  on public.agent_requests (is_test, created_at desc);
create index if not exists card_events_mode_idx
  on public.card_events (is_test, created_at desc);
