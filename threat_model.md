# Threat Model

## Project Overview

Margin OS (LabOS) is a multi-tenant dental lab management SaaS. A React + Vite frontend in `artifacts/labos` talks to an Express API in `artifacts/api-server`, which persists tenant data in PostgreSQL through Drizzle models in `lib/db`. Users include lab admins, lab technicians, and dentist portal users. Billing flows through Stripe, and the app accepts prescription text/images for AI-assisted Rx extraction.

Production scope for security scans is the Express API, the LabOS frontend, and shared libraries consumed by those artifacts. `artifacts/mockup-sandbox` is treated as dev-only and should be ignored unless a production code path proves it reachable. Built output under `dist/` should also be ignored unless it is the actual deployed source of truth.

## Assets

- **User accounts and sessions** — lab admin, technician, and dentist identities plus the `labos.sid` session cookie. Compromise allows impersonation and access to tenant data and workflow actions.
- **Tenant business data** — cases, stage history, dentist preferences, internal notes, invoices, and SLA status. Exposure would leak one dental practice or lab’s operational data to another.
- **Clinical / patient-adjacent data** — patient initials, prescription text, Rx images, shipping addresses, and outcome notes. These records are sensitive and must remain scoped to the proper lab and dentist practice.
- **Billing state** — Stripe customer IDs, subscription plan selection, invoices, and webhook-driven payment state. Tampering could affect subscription charges or account billing state.
- **Application secrets and integrations** — session secret, database credentials, Stripe connector access, and any AI provider credentials used by extraction flows.

## Trust Boundaries

- **Browser to API** — all client input is untrusted. The API must authenticate, authorize, validate, and protect every state-changing request.
- **Session boundary** — authentication is cookie-based. Any request that can cause the browser to send `labos.sid` must be treated as potentially attacker-triggered unless request authenticity is enforced.
- **Lab staff to dentist boundary** — lab admins/technicians can see lab-wide data, while dentist users must be restricted to their own `dentistClientId` records.
- **API to database** — the API has direct write access to all tenant records. Query scoping errors or unsafe writes can become full-tenant disclosure or tampering issues.
- **API to Stripe** — the server creates checkout sessions and processes Stripe webhooks. Webhook authenticity and billing metadata integrity are required.
- **AI ingestion boundary** — uploaded Rx text/images and preference context cross from user-controlled input into extraction logic and then into persisted prescription records.
- **Internal/dev to production boundary** — demo, seed, and dev-only surfaces must not grant privileged behavior when production routes are reachable on the public deployment.

## Scan Anchors

- **Production entry points**: `artifacts/api-server/src/app.ts`, `artifacts/api-server/src/index.ts`, `artifacts/api-server/src/routes/*.ts`, `artifacts/labos/src/main.tsx`
- **Highest-risk areas**: `routes/auth.ts`, `lib/session.ts`, `routes/cases.ts`, `routes/portal.ts`, `routes/dentists.ts`, `routes/stripe.ts`, `routes/rx.ts`
- **Public surfaces**: `/auth/login`, `/auth/signup`, `/public/demo-dashboard`, `/stripe/publishable-key`, `/api/stripe/webhook`
- **Authenticated surfaces**: most `/api/*` business routes, especially case, dentist, invoice, notification, and lab settings handlers
- **Dev-only areas to usually ignore**: `artifacts/mockup-sandbox`, `dist/`, demo assets not referenced by production server routing

## Threat Categories

### Spoofing

The application relies on cookie-backed sessions stored in `req.session.userId`. The system must ensure that only the legitimate account holder can establish a session, that no public route can impersonate another user, and that bootstrapped or invited users are not created with guessable credentials. Stripe webhooks must remain authenticated by signature verification before any billing-side effects occur.

### Tampering

Lab staff and dentist users can create or mutate cases, messages, notification state, preferences, and billing-related records. The server must validate all client input and must reject attacker-triggered cross-site state changes. Sensitive derived fields such as AI extraction results or applied preferences must not be blindly trusted when accepting client-submitted objects.

### Information Disclosure

This is a multi-tenant SaaS, so the most important confidentiality guarantee is tenant scoping. Dentist users must only see cases, files, invoices, shipping labels, and preferences tied to their own `dentistClientId`, while lab staff must remain scoped to their own `labId`. Error responses and logs must not leak secrets or sensitive business data.

### Denial of Service

Public authentication and webhook endpoints are internet-reachable and should avoid unbounded expensive work. AI extraction and large request bodies are higher-cost paths; they must remain bounded and should not be triggerable in a way that exhausts compute or storage for another tenant.

### Elevation of Privilege

Role separation between `lab_admin`, `technician`, and `dentist` is central to the app. The API must enforce server-side authorization on every route, especially handlers protected only by `requireAuth`. State-changing routes must resist CSRF, and account provisioning flows must not create easy paths from public internet access to authenticated tenant access. All database writes must remain scoped to the caller’s tenant and role.