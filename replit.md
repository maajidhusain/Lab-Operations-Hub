# Margin OS (LabOS)

A dental lab management SaaS with case tracking, SLA monitoring, Stripe billing, and a dentist portal.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — API server (port from `$PORT`)
- `pnpm --filter @workspace/labos run dev` — Vite frontend
- `pnpm --filter @workspace/db run push` — push DB schema (dev)
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/scripts run seed-stripe` — seed Stripe products (run once after Stripe connect)
- `pnpm run typecheck` — typecheck all packages

Required env vars: `DATABASE_URL`, `SESSION_SECRET`, `REPLIT_CONNECTORS_HOSTNAME`, `REPL_IDENTITY` or `WEB_REPL_RENEWAL`

## Stack

- **Monorepo**: pnpm workspaces, TypeScript 5.9, Node 24
- **Frontend**: React + Vite (`artifacts/labos`)
- **Backend**: Express 5 (`artifacts/api-server`)
- **Database**: PostgreSQL + Drizzle ORM (`lib/db`)
- **Payments**: Stripe via Replit connector (`stripe` integration), `stripe-replit-sync` syncs to `stripe.*` schema
- **Validation**: Zod v4, drizzle-zod
- **API codegen**: Orval (from OpenAPI spec in `lib/api-spec`)

## Where things live

- `lib/db/src/schema/` — Drizzle table definitions (source of truth for DB schema)
- `lib/api-spec/` — OpenAPI spec; run codegen after changes
- `artifacts/api-server/src/stripeClient.ts` — Stripe credential helper (Replit connector)
- `artifacts/api-server/src/routes/stripe.ts` — checkout session + publishable key endpoints
- `artifacts/api-server/src/index.ts` — `initStripe()` runs migrations, registers webhook, triggers backfill on startup
- `artifacts/api-server/src/app.ts` — webhook route registered BEFORE `express.json()` (required for Stripe signature verification)
- `scripts/src/seed-stripe-products.ts` — creates Bench/Studio/Partner products in Stripe

## Architecture decisions

- Stripe customer created at checkout time, stored as `labs.stripe_customer_id`
- `stripe.*` schema in the same DB (populated by `stripe-replit-sync`) enables server-side price lookups by `metadata->>'plan_id'`; falls back to inline `price_data` if not yet synced
- Webhook route uses `express.raw()` and is mounted before `express.json()` — never change this order
- Onboarding flow: create account → POST `/api/stripe/checkout` → redirect to Stripe Hosted Checkout → `/onboarding/success` on return
- SLA notifications are in-app only (no email); uses a rolling 24h dedup window in `sla_alert_state`

## Product

- Lab admin: case tracking, SLA timers, invoicing, shipping, team management, analytics
- Dentist portal: case submission, status tracking
- Onboarding: 2-step (lab info + plan selector → account credentials → Stripe Checkout)
- Plans: Partner $300/mo (pre-selected), Studio $250/mo, Bench $100/mo

## User preferences

- Spearmint primary (`#0D9488`), deep navy ink, Inter / JetBrains Mono fonts
- No email notifications (in-app SLA alerts only)

## Gotchas

- Always register Stripe webhook route BEFORE `express.json()` in `app.ts`
- Run `pnpm --filter @workspace/scripts run seed-stripe` once after first Stripe connect to populate products
- `stripe-replit-sync` migrations must run before `findOrCreateManagedWebhook` — `initStripe()` in `index.ts` handles this order
- Demo accounts are seeded separately via `pnpm --filter @workspace/scripts run seed` (or similar)

## Pointers

- Stripe skill: `.local/skills/stripe/SKILL.md`
- pnpm workspace conventions: `.local/skills/pnpm-workspace/SKILL.md`
