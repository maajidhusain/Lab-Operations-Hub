# LabOS — Functionality Memo

**Date:** May 2026
**Purpose:** Engineering and design specification for the v1 build. Distinct from the value proposition (sales) and competitive analysis (strategy) — this document is what we are *actually building*.

---

## 1. System Architecture (high-level)

```
┌──────────────────────────────────────────────────────────────────┐
│                        LabOS Web App                             │
│  ┌──────────────────────────┐  ┌──────────────────────────────┐ │
│  │     Lab Admin App        │  │      Dentist Portal          │ │
│  │  (admin / technician)    │  │     (dentist client)         │ │
│  └──────────┬───────────────┘  └──────────────┬───────────────┘ │
│             │                                  │                 │
└─────────────┼──────────────────────────────────┼─────────────────┘
              │                                  │
              ▼                                  ▼
       ┌────────────────────────────────────────────────┐
       │           Express API Server                   │
       │  RBAC middleware │ RLS context │ AI proxy      │
       └─────────┬───────────────────────┬──────────────┘
                 │                       │
                 ▼                       ▼
        ┌──────────────────┐    ┌─────────────────────┐
        │  Postgres + RLS  │    │  AI Rx Agent (LLM)  │
        │  Audit log       │    │  via Replit AI Int. │
        │  Encrypted PHI   │    └─────────────────────┘
        └──────────────────┘
                 │
                 ▼
        ┌──────────────────────────────────────────┐
        │  External integrations (v1 stub-ready)   │
        │  iTero Connect │ 3Shape Unite │ Stripe   │
        └──────────────────────────────────────────┘
```

---

## 2. Roles & Permissions

| Role | Scope | Can do |
|---|---|---|
| **Lab Admin** | Single lab | Everything in the lab — cases, billing, settings, team, invite dentists |
| **Lab Technician** | Single lab | View assigned production queue, advance case stages, log time, message dentists on assigned cases |
| **Dentist** | Multi-lab (their own client record per lab) | Submit cases, view their cases, message lab, view their invoices |

Enforcement: Postgres RLS on every PHI-touching table + middleware-level role checks. Audit log captures every write.

---

## 3. Data Model (entity overview)

| Entity | Purpose | Key fields |
|---|---|---|
| `labs` | Tenant root | id, name, logo_url, BAA accepted at, slug for portal subdomain |
| `users` | All people | id, email, role enum, lab_id (null for dentists), encrypted name |
| `dentist_clients` | Lab's dentist customers | id, lab_id, dentist_user_id, practice name, payment_terms (NET 15/30/60), credit_limit, payment_history_score |
| `products` | Lab catalog | id, lab_id, name, material, default turnaround days, price, lot_tracking_required |
| `cases` | Production unit | id, lab_id, dentist_client_id, patient_name (encrypted), patient_dob (encrypted), stage enum, due_date, assigned_technician_id, quality_risk enum, parent_case_id (for remakes), remake_reason_code |
| `tooth_records` | Per-tooth Rx detail | case_id, tooth_number_fdi, tooth_number_universal, surface, restoration_type, shade_system, shade_code, margin_design, material_id, material_lot_number |
| `case_files` | Attached files | case_id, file_type (scan/photo/model/document), storage_url, uploaded_by, source (manual/itero/3shape) |
| `prescriptions` | Raw + structured Rx | case_id, raw_text, raw_file_url, ai_extraction_status, ai_confidence, missing_fields[], clarification_draft |
| `case_stage_events` | Stage transition log | case_id, from_stage, to_stage, by_user_id, at, notes |
| `case_time_entries` | Tech time tracking | case_id, technician_id, start, end, phase |
| `messages` | Case-scoped chat | case_id, sender_user_id, sender_role, body, at |
| `invoices` | Billing | id, lab_id, dentist_client_id, status enum, total, terms, due_date, paid_at |
| `invoice_line_items` | Invoice rows | invoice_id, case_id (nullable), description, qty, unit_price |
| `audit_log` | HIPAA compliance | actor_user_id, lab_id, entity_type, entity_id, action, before, after, at |
| `baa_acceptances` | Compliance proof | lab_id, accepted_by_user_id, accepted_at, ip, version |
| `scanner_integrations` | Per-lab integration state | lab_id, vendor enum (itero/3shape/medit), credentials_encrypted, last_sync_at |

---

## 4. Functional Modules

### 4.1 AI Rx Intake (the wedge)

**Inputs:**
- Pasted text (email body)
- Uploaded PDF or image (paper Rx scan)
- Scanner-pushed case metadata (iTero/3Shape webhook)

**Processing:**
1. If file: OCR pass (extracted text)
2. LLM call (via Replit AI Integration) with extraction prompt
3. Returns: structured tooth records, restoration types, shades, materials, due date, confidence score, missing fields list, clarification draft

**Outputs:**
- Draft case (status: `awaiting_admin_review`)
- Side-by-side view: raw input on left, structured fields on right (admin can edit)
- One-click "Approve & Create Case" or "Send Clarification to Dentist"

**Constraints:**
- AI never auto-creates a case in production status — always draft
- Confidence below threshold (e.g., <0.7) auto-routes to clarification flow
- All extractions logged with model version for retraining

### 4.2 Case Management

**Stages:** `received` → `awaiting_info` → `in_production` → `qa` → `shipped` → `invoiced` → `closed`
Plus: `on_hold`, `cancelled`, `remake`

**Per-case features:**
- Tooth chart visualization (interactive — click tooth to see Rx details)
- Stage timeline with audit trail
- File gallery (scans, photos, models)
- Inline messaging thread
- Technician assignment with skill match suggestions
- Time tracking (clock in/out per case phase)
- Quality risk flag (manual in v1, AI in v2)
- Remake link (parent → child case relationship)

### 4.3 Production Queue (Technician View)

- Personal view: cases assigned to me, sorted by due date
- Priority badges: overdue, due today, due tomorrow, rush
- Stage advance buttons (with required fields gate — e.g., can't advance to `shipped` without tracking number)
- Time clock per case
- Skill-match alerts: "This implant case is unassigned — you have implant skill"

### 4.4 Dentist Portal

**Branded per lab:** lab logo, lab colors, lab name (no LabOS branding visible to dentist)

**Pages:**
- Dashboard: my active cases, awaiting-my-input, recently delivered
- Submit new case: tooth chart picker (click teeth to add), shade picker (Vita Classical/Vita 3D-Master visual swatches), restoration type, material preference, due date, file upload, notes
- Case list (mine only)
- Case detail (read-only stage view + messaging)
- Invoice history & balance

**Key UX rules:**
- Required fields are enforced by UI — not just backend (red-state inputs, no submit until complete)
- Status badges are LIVE (real-time updates via polling or websocket in v2)
- Mobile-responsive (dentists check on phones between patients)

### 4.5 Billing & Invoicing

**v1 (this build):**
- Auto-generate invoice when case marked `shipped` (configurable: at `shipped` or `invoiced` stage)
- Line items pull from product catalog price + any per-case adjustments
- Invoice statuses: draft / sent / partially_paid / paid / overdue
- Payment terms inherited from dentist client (NET 15/30/60)
- Aging report (current / 30+ / 60+ / 90+ buckets)
- Manual mark-paid action with note + amount + method (check/ACH/card/cash)

**v2 (designed but not built):**
- Stripe Connect onboarding for labs
- Dentist enters card/ACH on portal
- Auto-charge on due date or auto-reminder cadence
- Late fee policy (already a field on dentist client record)
- Take rate (1.5%) collected automatically

**Invariant:** schema designed for v2 from day one — no migration needed when payments launches.

### 4.6 Analytics Dashboard

**Top of dashboard (always visible):**
- Active cases by stage (bucket chart)
- WIP age distribution (cases by days-in-progress: 0-2, 3-5, 6-10, 11+)
- Overdue case count (red badge)
- Today's revenue (invoiced today)

**Drill-down reports:**
- First-pass yield trend (line chart, 90-day rolling)
- Turnaround time: median + P25/P75 by product type (box plot)
- Remake rate by dentist (sorted heat list — top remake-causing dentists at top)
- Remake rate by reason code (donut)
- Technician utilization (bar: assigned cases vs. capacity)
- Revenue by dentist (sorted bar, monthly)
- Outstanding A/R aging (bar by bucket)
- Material lot consumption (table — for FDA traceability audits)

### 4.7 Settings

- Lab profile (name, logo, address, license number)
- Team members (invite, role, skill tags)
- Dentist client list (invite to portal, set payment terms, view stats)
- Product catalog (CRUD with material selector, lot tracking toggle)
- Scanner integrations (connect iTero / 3Shape / Medit — v1: stub OK if no API key, manual STL upload as fallback)
- BAA status (view + re-accept)
- API keys (for v2 integrations)

---

## 5. HIPAA Architecture (non-negotiable)

| Layer | Implementation |
|---|---|
| **Tenant isolation** | Postgres Row-Level Security on every PHI-adjacent table, scoped by `lab_id`. Set via `SET LOCAL app.current_lab_id = ...` per request in middleware. |
| **PHI encryption at rest** | `patient_name`, `patient_dob`, `patient_notes` columns encrypted using `pgcrypto`. App layer decrypts on read. |
| **Audit log** | Every INSERT/UPDATE/DELETE on PHI tables logged to `audit_log` with actor, before/after, timestamp. Trigger-based (not application-layer-only). |
| **Access control** | Role checks at middleware + RLS at DB. Defense in depth — both must pass. |
| **BAA flow** | Lab onboarding requires BAA acceptance (modal with PDF + checkbox + timestamp + IP stored in `baa_acceptances`). |
| **File storage** | Object storage with signed URLs (short TTL); files never publicly accessible. Bucket region pinned to US. |
| **Session security** | HttpOnly cookies, CSRF tokens, session timeout 30min idle / 8hr absolute. |
| **Logging hygiene** | App logs strip PHI before write; structured logs only (JSON). |

---

## 6. Out of Scope (v1)

| Feature | Why deferred | When |
|---|---|---|
| In-browser 3D model viewer | Heavy build; download to local viewer is acceptable for v1 | v2 |
| AI image-based prep quality scoring | Needs labeled training data we don't have yet | v2 (pilot data collection in v1 enables this) |
| Embedded payment collection (Stripe Connect) | Schema ready; needs Stripe Connect onboarding flow + compliance | v2 |
| Shipping label printing + UPS/FedEx tracking ingest | Real value but adds carrier API scope; field exists for tracking number | v2 |
| Mobile app (native) | Mobile-responsive web is enough for v1 | v3 |
| QuickBooks / Xero sync | High customer ask but engineering is heavy; CSV export is v1 fallback | v2 |
| Multi-lab / DSO group features | Different ICP, defer until we have 50 single-lab customers | v3 |
| AI Case Triage (auto-assign technician) | Needs production data first | v2 |
| Cross-lab benchmarking ("you are 30% slower than peer labs") | Needs ≥50 labs to be meaningful | v3 |

---

## 7. Tech Stack (already scaffolded in this workspace)

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind + shadcn/ui + Recharts |
| API | Express 5 + TypeScript |
| Contract | OpenAPI 3.1 → Orval codegen → React Query hooks + Zod schemas |
| Database | Postgres + Drizzle ORM + Drizzle migrations |
| AI | Replit AI Integration (OpenAI-compatible) for Rx extraction |
| Auth (v1) | Replit Auth or Clerk (decide at build start) |
| File storage | Object storage with signed URLs |
| Hosting | Replit Deployments |

---

## 8. Build Sequence (engineering order)

1. **OpenAPI spec** — full entity model + endpoints + dashboard aggregates
2. **Codegen** — generate React Query hooks and Zod schemas
3. **Database schema (Drizzle)** — all entities + RLS policies + audit triggers + encrypted columns
4. **Express API routes** — all CRUD + aggregates, auth middleware, RLS context, AI Rx endpoint, scanner webhook stubs
5. **Seed data script** — full demo lab, 30+ cases, varied stages, dentists with realistic remake patterns
6. **Frontend — Lab Admin App** (parallel design subagent)
7. **Frontend — Dentist Portal** (parallel design subagent)
8. **AI Rx Agent integration** — wire LLM extraction into case creation flow
9. **Polish + seed-data tuning + analytics fidelity check**

---

## 9. Success Criteria for v1 Demo

A walkthrough that lands these moments in 5 minutes:

1. **The AI Rx moment.** Paste a messy email Rx → watch it extract tooth #14, shade A2, PFM crown, with a flag "missing margin design." Click "Send Clarification" → dentist receives draft message.
2. **The dentist portal moment.** Switch to dentist view (different login) → see live case status with stage timeline and a message from the lab.
3. **The dentist scorecard moment.** Open analytics → see Dr. Reynolds has a 22% remake rate vs. lab average of 6%. "That's the conversation we couldn't have before."
4. **The auto-invoice moment.** Mark a case `shipped` → invoice auto-generates with line items pulled from product catalog → shows up in dentist's portal balance.
5. **The margin moment.** Open a closed case → see total tech hours logged + material cost + revenue → margin calculated to the dollar.
