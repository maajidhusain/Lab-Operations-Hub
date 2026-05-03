# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

- `artifacts/api-server` — Express API (`@workspace/api-server`), shared backend.
- `artifacts/labos` — main LabOS web app (`/`). Restyled with the cockpit visual identity (spearmint primary, deep navy ink, Inter / JetBrains Mono); admin & portal dashboards reworked into mission-control layouts (status strip, KPI tiles, Needs Attention table, Live Operations Feed) while keeping all existing data, routes, and pages intact.
- `artifacts/lab-cockpit` — Mission-Control style Lab Admin cockpit (`/cockpit/`). Frontend-only React+Vite app that consumes the existing api-server (login, dashboard KPIs, needs-attention table, live ops feed, advance-case action). Cockpit visual identity (spearmint primary, deep navy ink, Inter / JetBrains Mono).
- `artifacts/mockup-sandbox` — canvas mockup preview server.

## SLA Notifications (Task #25)

In-app SLA alerts only. Per explicit user direction, the email channel was intentionally NOT implemented (user dismissed the SendGrid integration and selected "Skip email entirely — keep in-app only").

- Schema: `sla_notifications` (historical alert log), `sla_alert_state` (one row per lab/case/status with `last_alerted_at`, unique index on `(lab_id, case_id, status)`), and `lab_notification_prefs` (`{ inAppEnabled, recheckIntervalMinutes }`).
- Server: scheduler ticks every 60s and honors each lab's `recheckIntervalMinutes`. Stage-advance webhook also fires `evaluateLabSla` async. Dedupe uses `INSERT ... ON CONFLICT (lab_id, case_id, status) DO UPDATE SET last_alerted_at = now() WHERE last_alerted_at <= now() - interval '24 hours' RETURNING ...` against `sla_alert_state`, giving a true rolling-24h window that's atomic across concurrent scheduler / webhook / manual runs.
- API: `/api/sla-notifications` (list with authoritative unread count), `/run`, `/:id/read`, `/:id/dismiss`, `/mark-all-read`, and `/api/notification-prefs` (GET/PUT).
- UI: `NotificationsBell` in admin top bar; preferences card on `/settings`.
