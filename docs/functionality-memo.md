# LabOS — Functionality Memo

**Date:** May 2026
**Validated against:** 30 verbatim quotes from independent lab owners and dentist-customers (see `validation_findings.md`)
**Purpose:** Engineering and design specification for the v1 build. Distinct from the value proposition (sales) and competitive analysis (strategy) — this is what we are *actually building*.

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
| **Dentist** | Multi-lab (their own client record per lab) | Submit cases, view their cases, message lab, view their invoices, **send their own CAD design files (when lab permits)** |

Enforcement: Postgres RLS on every PHI-touching table + middleware-level role checks. Audit log captures every write.

---

## 3. Data Model (entity overview — updated for validation findings)

| Entity | Purpose | Key fields |
|---|---|---|
| `labs` | Tenant root | id, name, logo_url, BAA accepted at, slug for portal subdomain |
| `users` | All people | id, email, role enum, lab_id (null for dentists), encrypted name |
| `dentist_clients` | Lab's dentist customers | id, lab_id, dentist_user_id, practice_name, payment_terms, credit_limit, payment_history_score, **`preferences`** (NEW: long-text tribal knowledge field — *"Dr. Smith always wants extra mesial contour, stump shade tends to come in ND2"*), **`accepts_dentist_cad`** (NEW: bool — does this dentist send their own CAD files?), pms_external_id (v2 prep) |
| `products` | Lab catalog | id, lab_id, name, material, default turnaround days, price, lot_tracking_required |
| `cases` | Production unit | id, lab_id, dentist_client_id, patient_name (encrypted), patient_dob (encrypted), stage enum, due_date, assigned_technician_id, quality_risk enum, parent_case_id (for remakes), remake_reason_code, scanner_case_id (v2 prep) |
| `tooth_records` | Per-tooth Rx detail | case_id, tooth_number_fdi, tooth_number_universal, surface, restoration_type, shade_system, shade_code, margin_design, material_id, material_lot_number |
| `case_files` | Attached files | case_id, file_type (rx_photo/scan/photo/model/document/**`fit_verification_photo`** NEW/**`dentist_cad`** NEW), storage_url, uploaded_by, **`source`** enum (manual/itero/3shape/medit/email — v2 prep) |
| `prescriptions` | Raw + structured Rx | case_id, raw_text, raw_file_url, ai_extraction_status, ai_confidence, missing_fields[], clarification_draft, clarification_sent_at |
| `case_stage_events` | Stage transition log | case_id, from_stage, to_stage, by_user_id, at, notes |
| `case_time_entries` | Tech time tracking | case_id, technician_id, start, end, phase |
| `case_outcomes` (NEW) | Post-delivery fit verification | case_id, outcome enum (`seated_well` / `minor_adjustment` / `did_not_fit` / `not_yet_seated`), photo_url (optional), reported_by_user_id, reported_at, notes |
| `messages` | Case-scoped chat | case_id, sender_user_id, sender_role, body, is_clarification_request, at |
| `invoices` | Billing | id, lab_id, dentist_client_id, status enum, total, terms, due_date, paid_at, external_ref (v2 QBO prep) |
| `invoice_line_items` | Invoice rows | invoice_id, case_id (nullable), description, qty, unit_price |
| `audit_log` | HIPAA compliance | actor_user_id, lab_id, entity_type, entity_id, action, before, after, at |
| `baa_acceptances` | Compliance proof | lab_id, accepted_by_user_id, accepted_at, ip, version |
| `scanner_integrations` | Per-lab integration state | lab_id, vendor enum, credentials_encrypted, last_sync_at |

**Three changes driven by validation:**
1. `dentist_clients.preferences` — captures tribal knowledge that today lives in the senior tech's head
2. `dentist_clients.accepts_dentist_cad` — answers Quote 27 (*"labs don't want to work with you"*)
3. `case_outcomes` table — captures the "fit" outcome that operators describe as the single most important word

---

## 4. Functional Modules

### 4.1 AI Rx Intake (the wedge)

**Inputs:**
- Pasted text (email body)
- Uploaded PDF or image (paper Rx scan / handwritten Rx photo)
- Scanner-pushed case metadata (iTero/3Shape webhook — v1.5)

**Processing:**
1. If file: image upload to object storage
2. LLM call (via Replit AI Integration with Anthropic Claude 3.5 Sonnet vision) with extraction prompt
3. Returns: structured tooth records, restoration types, shades, materials, due date, per-field confidence, missing fields list, ambiguities, AI-drafted clarification message

**Outputs:**
- Draft case (status: `awaiting_clarification` if missing fields, `received` if complete)
- Side-by-side view: raw input on left, structured fields on right (admin can edit)
- One-click "Approve & Create Case" or "Send Clarification to Dentist"

**Constraints:**
- AI never auto-creates a case in production status — always draft requiring human approval
- Confidence below threshold (e.g., <0.7) auto-routes to clarification flow
- All extractions logged with model version for retraining

### 4.2 Case Management

**Stages:** `awaiting_clarification` → `received` → `in_production` → `qa` → `shipped` → `invoiced` → `closed`
Plus: `on_hold`, `cancelled`, `remake`

**Per-case features:**
- Tooth chart visualization (interactive — click tooth to see Rx details)
- Stage timeline with audit trail
- File gallery (scans, photos, models, **fit verification photos**, **dentist-sent CAD files**)
- Inline messaging thread
- Technician assignment with skill match suggestions (v2)
- Time tracking (clock in/out per case phase)
- Quality risk flag (manual in v1, AI in v2)
- Remake link (parent → child case relationship)
- **Fit outcome capture** (NEW) — see §4.6

### 4.3 Production Queue (Technician View)

- Personal view: cases assigned to me, sorted by due date
- Priority badges: overdue, due today, due tomorrow, rush
- Stage advance buttons (with required fields gate — e.g., can't advance to `shipped` without tracking number)
- Time clock per case
- **Dentist preferences callout** (NEW) — when working a case, the assigned dentist's `preferences` field is shown as an inline note ("Dr. Smith always wants extra mesial contour")

### 4.4 Dentist Portal

**Branded per lab:** lab logo, lab colors, lab name (no LabOS branding visible to dentist)

**Pages:**
- Dashboard: my active cases, awaiting-my-input (clarification requests), recently delivered, **fit outcome prompt** ("Did Case PDL-2026-0042 seat well?" — NEW)
- Submit new case: tooth chart picker (click teeth to add), shade picker (Vita Classical/Vita 3D-Master visual swatches), restoration type, material preference, due date, file upload (photo Rx OR structured form OR upload your own CAD file when permitted), notes
- Case list (mine only)
- Case detail (read-only stage view + messaging + fit outcome capture for delivered cases)
- Invoice history & balance

**Key UX rules:**
- Required fields are enforced by UI, not just backend
- Status badges are LIVE (real-time updates via polling or websocket in v2)
- Mobile-responsive (dentists check on phones between patients)

### 4.5 Billing & Invoicing

**v1 (this build):**
- Auto-generate invoice when case marked `shipped`
- Line items pull from product catalog price + per-case adjustments
- Invoice statuses: draft / sent / partially_paid / paid / overdue
- Payment terms inherited from dentist client (NET 15/30/60)
- Aging report (current / 30+ / 60+ / 90+ buckets)
- Manual mark-paid with note + amount + method

**v2 (designed but not built):** Stripe Connect onboarding, dentist enters card/ACH on portal, auto-charge on due date, late fee policy, take rate (1.5%) collected automatically.

**Invariant:** schema designed for v2 from day one — no migration when payments launches.

### 4.6 Fit Verification (NEW — driven by validation)

**Why this exists:** "Fit" is the single most outcome-relevant word in operator vocabulary. *"It just doesn't fit so frustrating to me and the patients makes them feel like they're not in good hands"* (dentist customer, validation Quote 16). Every other LMS treats case completion as a binary `shipped` event. We capture the actual outcome.

**Flow:**
1. Case advances to `shipped` → invoice auto-generates → 7 days later, dentist sees a banner on their portal dashboard: *"Did Case PDL-2026-0042 seat well? Your feedback helps Precision Dental Lab improve."*
2. Dentist clicks → 4-option modal: `Seated well` / `Minor adjustment needed` / `Did not fit` / `Not yet seated`
3. If `Did not fit`: dentist optionally uploads a photo and adds notes; case auto-flags for remake review on lab side
4. Lab dashboard shows aggregate **First-Pass Fit Rate** (e.g., 94% over last 30 days) and per-dentist fit rate (the new column on the dentist scorecard alongside remake rate)

**Why this is a moat:** No competitor measures this. It surfaces the operational metric operators actually care about and gives the lab a defensible scorecard ("our fit rate is 94% vs industry average ~85%") to use in marketing.

### 4.7 Tribal Knowledge Capture (NEW — driven by validation)

**Why this exists:** *"Pay a technician you find a good technician and you pay him well and then another dentist will pay him $10,000 a year more and take him from you"* (Sharp, Quote 22). When the senior tech leaves, decades of accumulated dentist preferences walk out the door. Today this knowledge lives in one person's head.

**Flow:**
- Each `dentist_client` has a free-text `preferences` field, edit-anywhere by lab staff with role `lab_admin` or `technician`
- The field is **shown inline in three places**:
  1. The technician queue card when the case is assigned
  2. The case detail page in a sidebar callout
  3. The dentist client detail page as the headline section
- Suggested template (placeholder): *"Shade preferences: tends to come in ND2 to ND3. Margin: prefers shoulder. Patient base: lots of bruxism — heavier occlusal contacts. Pet peeves: hates open contacts mesial."*
- Last edit is timestamped + attributed; senior tech edits become the institutional memory before they retire

**Why this is a moat:** Once a lab has 2 years of preferences captured across all their dentists, switching software means losing the institutional memory. This is the deepest stickiness layer in the product.

### 4.8 Dentist-Sent CAD Files (NEW — driven by validation)

**Why this exists:** *"Labs don't want to work with you… lab said if you're going to design we don't want to work with you"* (Ira, Quote 27). Some forward-leaning dentists do their own CAD design and want to send the files; many labs refuse. We give labs a structured way to opt in per dentist.

**Flow:**
- `dentist_clients.accepts_dentist_cad` is a per-dentist toggle (lab admin sets)
- When enabled, the dentist's portal `/portal/submit` page shows an additional file-upload zone: *"Upload your CAD design (.dentalCAD, .stl, .ply, .obj)"*
- Lab sees the file in the case detail file gallery with a `dentist_cad` badge
- Lab can mark the design as `accepted_as_is`, `modified`, or `rejected_redesigned` — feeds analytics later

### 4.9 Production Queue (Technician View) — refined

- Personal view: cases assigned to me, sorted by due date
- Priority badges: overdue, due today, due tomorrow, rush
- **Dentist preferences callout** on each card (NEW)
- Stage advance buttons with required fields gate

### 4.10 Analytics Dashboard (refined)

**Top of dashboard (always visible):**
- Active cases by stage (bucket chart)
- WIP age distribution
- Overdue case count (red badge)
- Today's revenue (invoiced today)
- **First-Pass Fit Rate** (NEW — e.g., "94% — up from 89% last quarter")

**Drill-down reports:**
- Fit rate trend (line chart, 90-day rolling) — NEW
- Turnaround time: median + P25/P75 by product type (box plot)
- **Fit rate AND remake rate by dentist** (sorted heat list — *"Dr. Patel: fit 71% / remake 22%, action needed"*)
- Remake rate by reason code (donut)
- Technician utilization (bar)
- Revenue by dentist (sorted bar, monthly)
- Outstanding A/R aging (bar by bucket)
- Material lot consumption (table — for FDA traceability audits)

### 4.11 Settings

- Lab profile (name, logo, address, license number)
- Team members (invite, role, skill tags)
- Dentist client list (invite to portal, set payment terms, **edit preferences**, **toggle accepts_dentist_cad**, view stats)
- Product catalog (CRUD with material selector, lot tracking toggle)
- Scanner integrations (v1: stub OK; manual STL upload as fallback)
- BAA status (view + re-accept)
- API keys (for v2 integrations)
- "Reset Demo Data" button (hackathon only)

---

## 5. HIPAA Architecture (non-negotiable)

| Layer | Implementation |
|---|---|
| **Tenant isolation** | Postgres Row-Level Security on every PHI-adjacent table, scoped by `lab_id`. Set via `SET LOCAL app.current_lab_id = ...` per request in middleware. |
| **PHI encryption at rest** | `patient_name`, `patient_dob`, `patient_notes` columns encrypted using `pgcrypto`. App layer decrypts on read. |
| **Audit log** | Every INSERT/UPDATE/DELETE on PHI tables logged to `audit_log` with actor, before/after, timestamp. Trigger-based. |
| **Access control** | Role checks at middleware + RLS at DB. Defense in depth. |
| **BAA flow** | Lab onboarding requires BAA acceptance (modal with PDF + checkbox + timestamp + IP). |
| **File storage** | Object storage with signed URLs (short TTL); files never publicly accessible. Bucket region pinned to US. |
| **Session security** | HttpOnly cookies, CSRF tokens, session timeout 30min idle / 8hr absolute. |
| **Logging hygiene** | App logs strip PHI before write; structured logs only. |

---

## 6. Out of Scope (v1)

| Feature | Why deferred | When |
|---|---|---|
| In-browser 3D model viewer | Heavy build; download to local viewer is acceptable | v2 |
| AI image-based prep quality scoring | Needs labeled training data we don't have yet | v2 |
| Embedded payment collection (Stripe Connect) | Schema ready; needs Stripe Connect onboarding flow | v2 |
| Shipping label printing | Field exists for tracking number; Shippo integration in v1.5 | v1.5 |
| **Inbound email Rx forwarding** | The `cases@labname.labos.com` ingestion path | **v1.5 (must-do)** |
| Mobile app (native) | Mobile-responsive web is enough | v3 |
| QuickBooks / Xero sync | Schema ready; CSV export is v1 fallback | v2 |
| Multi-lab / DSO group features | Different ICP | v3 |
| AI Case Triage (auto-assign technician) | Needs production data first | v2 |
| Cross-lab benchmarking | Needs ≥50 labs to be meaningful | v3 |

---

## 7. Tech Stack (already scaffolded in this workspace)

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind + shadcn/ui + Recharts |
| API | Express 5 + TypeScript |
| Contract | OpenAPI 3.1 → Orval codegen → React Query hooks + Zod schemas |
| Database | Postgres + Drizzle ORM + Drizzle migrations |
| AI | Replit AI Integration (Anthropic Claude 3.5 Sonnet) for Rx extraction |
| Auth (v1) | Email/password with bcrypt + express-session; demo-account quick-fill |
| File storage | Object storage with signed URLs |
| Hosting | Replit Deployments |

---

## 8. Build Sequence

1. **OpenAPI spec** — full entity model + endpoints + dashboard aggregates (including `case_outcomes`, `preferences`, `accepts_dentist_cad`, fit-rate aggregates)
2. **Codegen** — generate React Query hooks and Zod schemas
3. **Database schema (Drizzle)** — all entities + RLS policies + audit triggers + encrypted columns
4. **Express API routes** — CRUD + aggregates, auth middleware, RLS context, AI Rx endpoint, scanner webhook stubs
5. **Seed data script** — full demo lab, 30+ cases (including one with fit-photo evidence), dentists with realistic preferences populated
6. **Frontend — Lab Admin App** (parallel design subagent)
7. **Frontend — Dentist Portal** (parallel design subagent)
8. **AI Rx Agent integration** — wire LLM extraction into case creation flow
9. **Polish + seed-data tuning + analytics fidelity check**

---

## 9. Success Criteria for v1 Demo

A walkthrough that lands these moments in 5 minutes:

1. **The pharmacy moment.** Demo opens with the Shatkin FIRST quote: *"You wouldn't send an unsigned prescription to Walgreens."* Sets up the wedge.
2. **The AI Rx moment.** Drop a paper Rx photo → watch fields stream in → flag missing margin design → AI-drafted clarification message ready to send.
3. **The phone-as-enemy moment.** Switch to lab admin view → notification badge ("1 case awaiting clarification") → click → see the AI's drafted message ("Hi Dr. Reynolds — for case PDL-2026-0042 we need the margin design for tooth #14...") → admin sends.
4. **The dentist portal moment.** Switch to dentist view → see live case status with stage timeline + the message thread.
5. **The dentist scorecard moment.** Open analytics → Dr. Patel at 22% remake AND 71% fit rate vs lab average 6% / 94%. *"This is the conversation the lab couldn't have before."*
6. **The fit verification moment.** Show a delivered case with a `Did not fit` outcome and uploaded photo evidence. *"This is what other LMS treat as just `shipped`. We capture the truth."*
7. **The tribal knowledge moment.** Open Dr. Reynolds' client page → show the preferences field populated with notes. *"When senior tech Mei retires next year, this knowledge stays."*
8. **The auto-invoice + margin moment.** Mark a case `shipped` → invoice auto-generates → open a closed case → margin calculated to the dollar.
