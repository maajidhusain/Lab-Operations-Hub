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
