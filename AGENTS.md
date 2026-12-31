<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Leash — project rules for agents

**Leash is an AI Agent Spending Firewall on Vibed white-label virtual cards** (hackathon build). The backend and the dashboard UI (landing `/` + Firewall Console `/dashboard` in `components/`) are complete; remaining work is hardening, polish and new features — never remove an existing route, security check or console feature.

## Ground rules

- **Vibed API reference is the source of truth**: https://vibed.cards/llms.txt (OpenAPI: https://vibed.cards/openapi.json). Never guess field names, status codes or webhook payloads — check the spec (or `lib/vibed.ts`, which encodes it).
- **Secrets are server-only**: `VIBED_API_KEY`, `VIBED_WEBHOOK_SECRET`, `PRIVY_APP_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`. Never import `lib/supabase.ts`, `lib/vibed.ts`, `lib/auth.ts`, `lib/db.ts` or `lib/firewall.ts` from a client component (they are guarded by `server-only`).
- **Never persist sensitive Vibed values**: card `number`/`cvv`/`details_url` from `?reveal=true`, or `wallet_link` from wallet-code. Pass them straight to the cardholder response only.
- **Every Vibed POST sends an `Idempotency-Key` header** (already handled inside `lib/vibed.ts`).
- **The firewall's deterministic rules are never bypassable by the LLM** — the LLM can only add reasons and escalate (`allow → review → veto`).
- In user-facing strings, always call it a **"virtual card"**.
- Routes: all user routes (except `/api/health` and `/api/webhooks/vibed`) must go through `authenticate(req)` + ownership checks (`getCardForUser`). Zod-validate every request body (`lib/schemas.ts`).
- Webhook handling order in `app/api/webhooks/vibed/route.ts` matters: verify HMAC signature → check duplicate → process → only then mark handled.

## Conventions

- App Router, no `src/` dir, `@/*` import alias, TypeScript strict (`npx tsc --noEmit` must pass).
- Error responses use the envelope `{ "error": { "code", "message" } }` (`lib/api.ts`).
- Supabase access only through the service-role client in `lib/supabase.ts`; schema changes go into a new `supabase/migrations/*.sql` file.
