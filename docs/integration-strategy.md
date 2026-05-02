# LabOS — Current Dental Lab Stack & Integration Strategy

**Date:** May 2026
**Validated against:** 30 verbatim quotes from independent lab owners and dentist-customers (see `validation_findings.md`)
**Purpose:** Map the actual technology a working dental lab uses today, identify where LabOS sits in that stack, and present concrete options for either **integrating with** or **replacing** each layer.

---

## 1. The Real Dental Lab Stack (2026) — calibrated by validation

A typical 10-technician independent lab is running **8–12 distinct systems that mostly don't talk to each other**. But validation revealed something important: **a sizable fraction of small labs (1–4 techs) run no LMS at all** — just paper, Excel, and email.

```
DENTIST PRACTICE                                    LAB
─────────────────                                   ───
Practice Mgmt System  ──email/fax──┐
(Dentrix / Eaglesoft /             │
 Open Dental / Curve)              │
                                   ├──► INTAKE: email inbox (DOMINANT),
Intraoral Scanner ──OEM portal────►│         paper Rx pile, scanner portals,
(iTero / TRIOS / Medit /           │         occasional EasyRx
 Primescan / Carestream)           │
                                   │       PRODUCTION: exocad or 3Shape Dental System
Paper Rx pad ──photo/mail/scan────►┘         → CAM (Hyperdent/Millbox/WorkNC)
                                             → Mills (Roland/Imes-Icore/VHF)
                                             → 3D printers (Formlabs/SprintRay/Carbon)
                                             → Sintering furnaces (Programat etc)

                                           OPERATIONS: Magic Touch / Evident / LabStar /
                                                       Seazona / 3Shape LMS / EasyRx
                                                       — OR a whiteboard + Excel + the
                                                         lab owner's brain
                                                         (validated: ~30–40% of small labs)

                                           BACK OFFICE: QuickBooks Desktop or Online
                                                        Gmail/Outlook
                                                        Google Drive / Dropbox
                                                        UPS WorldShip / FedEx Ship Manager
```

### Hard facts (validated against operator interviews)

| Layer | Reality | Validation note |
|---|---|---|
| **Practice Management Software (dentist side)** | Dentrix + Eaglesoft + Open Dental ≈ >50% of US practices | Not surfaced as direct pain in operator dataset |
| **Intraoral Scanners** | iTero, TRIOS, Medit, Primescan, Carestream — each with own cloud portal. >50% adoption among US dentists | Operators describe scanner files as one of many input channels — not primary intake |
| **CAD** | exocad (~80% of independent labs) and 3Shape Dental System (premium closed) | Validated: *"every lab has their own workflow"* (Quote 26); CAD interoperability is a sub-pain |
| **CAM** | Hyperdent, Millbox, WorkNC Dental | Not surfaced |
| **Mills / Printers** | Proprietary firmware; queued via CAM | Not surfaced |
| **Lab Management Software (LMS)** | Magic Touch, Evident, LabStar, Seazona, 3Shape LMS, EasyRx | **Validation: zero direct mentions across 30 operator quotes** — these are invisible to the small-lab segment we serve |
| **Accounting** | QuickBooks (~80%+ small business share) | Implied by AR pain (Quotes 19–21) |
| **Shipping** | UPS WorldShip / FedEx Ship Manager desktop apps | Not surfaced as acute pain |
| **Communication** | **Email is the dominant Rx submission method by volume** | Heavily validated: most Rx pain quotes describe missing fields in email/paper, not portals |

---

## 2. Where LabOS Sits in That Stack (refined)

LabOS is the **operations + intake + back-office orchestration layer**. We are not building CAD, CAM, scanner firmware, or accounting from scratch.

| Stack layer | LabOS strategy | Reasoning (with validation calibration) |
|---|---|---|
| Dentist's Practice Management Software | **Ignore in v1, integrate later** | Not a validated pain in operator interviews |
| Intraoral scanner cloud portals | **Integrate (high-ROI for mid-market)** | For micro-labs, less critical — they accept manual STL upload today |
| **Paper Rx / email Rx** | **REPLACE with the AI Rx wedge** | **THE most validated pain in the dataset.** This is our magic moment. |
| CAD (exocad / 3Shape) | **Integrate (file handoff + metadata)** + **accept dentist-sent CAD files** (NEW) | Quote 27 (*"labs don't want to work with you"*) makes accepting dentist-sent CAD a quiet differentiator |
| CAM, mills, printers, furnaces | **Ignore** | Hardware-locked; no realistic path |
| Lab Management Software | **REPLACE for mid-market, FILL the gap for micro** | Validation: micro-labs have no LMS to replace — we're their first software |
| Accounting (QuickBooks) | **Integrate (sync invoices + payments)** | Lab owners will not migrate off QB |
| Shipping (UPS/FedEx) | **Integrate (label printing + tracking)** | Not validated as acute, but mature carrier APIs make this a quick win |
| Email/comms | **REPLACE for Rx + clarifications** | Validated as the highest-volume intake channel |

### The single most important change from validation

**Inbound email Rx forwarding** moves from "v1.5 nice-to-have" to **"day-31 absolute-must-ship."** Here's why:

- Operators describe email as the dominant Rx channel
- Micro-labs have no portal habit to convert from
- A `cases@labname.labos.com` forwarding address is the **lowest-friction adoption path possible** — lab tells dentists "forward your Rx emails here" and onboards 100 dentists in a week with zero behavior change required from the dentist side
- For micro-labs, this is more important than scanner integration

---

## 3. Integration Options, Layer by Layer

### 3.1 Email Rx Ingestion ⭐ HIGHEST-PRIORITY POST-HACKATHON INTEGRATION (elevated from v1.5)

| Option | Effort | What we get |
|---|---|---|
| **Dedicated `cases@labname.labos.com` forwarding address** | 1 wk via Postmark/SendGrid Inbound Parse | Lab tells dentists "forward your Rx emails here." LabOS auto-runs the AI agent on body + attachments. **Zero behavior change for the dentist.** |
| **Gmail/Outlook OAuth inbox sync** | 3 wks | LabOS reads the lab's existing inbox; auto-creates draft cases |
| **IMAP polling on lab's existing email** | Medium | Same idea, less elegant |

**Sequence (revised):** v1 = out of scope (the AI Rx wedge handles photo upload via the portal). **v1.5 = MUST-DO inbound email forwarding** — the single best follow-on feature for the validated micro-lab segment.

### 3.2 Intraoral Scanner Ingestion (high-ROI for mid-market+)

| Vendor | Portal | Path | Effort | Viability |
|---|---|---|---|---|
| **3Shape (TRIOS)** | 3Shape Unite, 3Shape Communicate | Public API (TRIOS Inbox API) — webhook + REST | 2–3 wks | High — 3Shape welcomes 3rd-party LMS |
| **Align (iTero)** | iTero MyAligntech, iTero Connect | OEM partnership required (Align gate-keeps); or via Cyrtina/DDX aggregator | 6–8 wks + partnership | Medium |
| **Medit** | Medit Link | Public API (OAuth2 + webhooks) | 2–3 wks | High — most open of the OEMs |
| **Dentsply Sirona (Primescan/Cerec)** | Sirona Connect | Limited public API; mostly closed | High | Low |
| **Carestream** | Carestream Cloud Portal | Limited API | Medium | Low — small market share |
| **DDX (Henry Schein) / Cyrtina (Bego)** | Multi-OEM aggregators | Routing aggregators | Medium | High — single integration, multi-vendor reach |

**Sequence:** v1 = manual STL upload (already in schema). v2 = 3Shape Unite + Medit Link APIs. v2.5 = Align partnership for iTero. v3 = DDX/Cyrtina catch-all aggregator.

### 3.3 CAD Software (exocad / 3Shape Dental System) — ENHANCED with dentist-side acceptance

Most-asked lab integration. Lab techs live in CAD; they want LabOS data flowing in, not retyped. **Validation added a second dimension: accepting dentist-side CAD files** when the dentist does their own design (Quote 27).

| Vendor | Path | Effort | What we get |
|---|---|---|---|
| **exocad DentalCAD** | DentalShare cloud + write `.dentalCAD` project files with case metadata pre-filled | 3–4 wks | Click "Open in CAD" from a LabOS case → CAD opens with patient/tooth/restoration/material/shade pre-populated. **Saves ~5 min per case.** |
| **3Shape Dental System** | 3Shape Communicate + ManagementStudio API | 4–6 wks | Same outcome inside their ecosystem |
| **Network folder fallback** | Save STL to a watched folder | Trivial | Manual but functional |
| **Accept dentist-sent CAD files** (NEW) | Per-dentist toggle on `dentist_clients`; portal upload zone for `.dentalCAD/.stl/.ply/.obj` | Trivial (built in v1) | Quote 27 differentiator: *"we work with dentists who design"* |

**Sequence:** v1 = accept dentist-sent CAD (toggle + upload). v2 = exocad project-file handoff. v2.5 = 3Shape Dental System. v3 = bidirectional (CAD-completed jobs auto-advance LabOS case from `in_production` → `qa`).

### 3.4 Accounting (QuickBooks)

Lab owners are not migrating off QuickBooks. Be a good citizen.

| Option | Effort | Best for |
|---|---|---|
| **QuickBooks Online API direct** | 3–4 wks | QBO customers (~40% of small labs) |
| **QuickBooks Desktop via Web Connector** | 6 wks | QB Desktop customers (~50% of labs) |
| **CSV export only** | Trivial | All labs (v1) |
| **DentaLab for QuickBooks partnership** | 1–2 wks | Probably skip |
| **Replace QuickBooks entirely** | ❌ | Bad idea. Accountants demand QB. |

**Sequence:** v1 = CSV export. v2 = QBO API direct (two-way: invoices LabOS→QBO, payments QBO→LabOS). v2.5 = QB Desktop Web Connector.

### 3.5 Shipping (UPS / FedEx)

| Option | Effort | What we get |
|---|---|---|
| **Shippo or EasyPost aggregator** | 1–2 wks | One integration covers UPS/FedEx/USPS/DHL. Print labels directly from case detail. |
| **Direct UPS Developer Kit + FedEx Web Services** | 3–4 wks per carrier | Lower per-label cost; more control |
| **AfterShip / 17track for inbound tracking** | Low | Webhook → case auto-updates to `delivered` when carrier confirms |

**Sequence:** v1 = tracking number is a free-text field. v1.5 = Shippo/EasyPost integration. v2 = AfterShip auto-tracking.

### 3.6 Dentist Practice Management Software (Dentrix / Eaglesoft / Open Dental)

The holy grail. If we ingest from PMS, we eliminate retyping completely.

| Vendor | API maturity | Path | Effort | ROI |
|---|---|---|---|---|
| **Open Dental** | Fully open source REST API | Direct REST | 2–3 wks | High for the ~15% on Open Dental |
| **Curve Dental** | Cloud-native, has API | Medium | Medium | Growing share |
| **Dentrix Ascend** | Cloud-native, partner program | Medium-High | Medium | Growing |
| **Dentrix (Henry Schein One)** | Closed; Dentrix Vault API (paid partnership) | Months + $$$ | Slow but huge market | Pursue once we have credibility |
| **Eaglesoft (Patterson)** | Closed; Patterson Direct partner | Very High | Medium | |

**Sequence:** v2 = Open Dental REST API. v3 = Curve + Dentrix Ascend. v3+ = Dentrix Vault and Patterson partnerships.

### 3.7 Communication (the dentist clarification loop)

| Option | Effort | What we get |
|---|---|---|
| **In-portal messaging only** (current v1) | Done | Dentist must log in to see clarification |
| **Email notifications (SendGrid/Postmark)** | 3 days | "Lab needs info on Case PDL-2026-0042" → magic-link to portal |
| **SMS notifications (Twilio)** | 3 days | High-priority urgent clarifications |
| **Slack/Teams notifications for lab side** | 3 days | Lab admin gets a Slack ping on new clarification request |

**Sequence:** v1 = in-portal + dashboard notification (the wedge demo). v1.5 = email magic-links. v2 = SMS + Slack.

### 3.8 Payments (the business model unlock)

| Option | Effort | Take rate |
|---|---|---|
| **Stripe Connect (Standard or Express)** | 3–4 wks | 1.5–2% of GMV |
| **ACH-only via Plaid + Stripe** | Medium | Lower take rate, lab-friendly |
| **Stripe Terminal (card-present)** | Low | On-site pickup payments |

**Sequence:** v1 = manual mark-paid (schema ready). v2 = Stripe Connect Standard onboarding.

---

## 4. The Replace-vs-Integrate Decision Matrix (revised)

| Layer | v1 (now) | v2 (90 days) | v3+ | Posture |
|---|---|---|---|---|
| AI Rx intake (paper/email/photo) | ✅ Built | Email forwarding (elevated) | Multi-language OCR | **REPLACE** |
| Lab management software | ✅ Built | Production scheduling AI | Cross-lab benchmarking | **REPLACE for mid-market, FILL for micro** |
| Dentist portal | ✅ Built | White-label domains | Embedded in PMS | **REPLACE** |
| **Fit verification** (NEW) | ✅ Built | Aggregate benchmarking | AI prep quality scoring | **OWN** |
| **Tribal knowledge capture** (NEW) | ✅ Built | Auto-suggest from case history | Cross-lab pattern detection | **OWN** |
| Accept dentist-sent CAD files (NEW) | ✅ Built (toggle + upload) | exocad bidirectional | CAD design review workflow | **OWN** |
| Scanner ingestion | Manual STL | 3Shape + Medit APIs | iTero, Carestream | **INTEGRATE** |
| CAD (exocad/3Shape) | Out | exocad project-file handoff | Bidirectional sync | **INTEGRATE** |
| CAM/Mills/Printers | Out | Out | Job queue webhook | **IGNORE** |
| Accounting (QuickBooks) | CSV | QBO API | QB Desktop Web Connector | **INTEGRATE** |
| Shipping (UPS/FedEx) | Out | Shippo/EasyPost | Direct carrier APIs | **INTEGRATE** |
| Practice Management Systems | Out | Open Dental | Dentrix Ascend, Curve | **INTEGRATE** (slow) |
| **Email Rx (elevated)** | Out | **Inbound parse (v1.5 must-do)** | Inbox OAuth | **INTERCEPT** then replace |
| Comms (notifications) | In-portal | Email magic-links | SMS, Slack | **AUGMENT** |
| Payments | Manual | Stripe Connect | Multi-rail | **OWN** (take rate) |

---

## 5. Recommended Hackathon Posture (v1, this build)

The 24-hour build needs to do six things on the integration map:

1. **Replace the LMS layer** (or fill it for micro-labs) — case management, queue, dashboard, billing list. ✅
2. **Replace the Rx intake layer with the AI wedge** — paper photo → structured case. ✅
3. **Stub the scanner ingestion layer** — manual STL upload field on the portal Submit page. ✅
4. **Build fit verification** — case_outcomes table + post-delivery dentist prompt + first-pass fit rate metric. ✅ NEW
5. **Build tribal knowledge capture** — preferences field on dentist_clients shown inline in three places. ✅ NEW
6. **Schema-prepare for everything else** — `case_files.source` enum, `invoices.external_ref`, `dentist_clients.pms_external_id`, `cases.scanner_case_id` so v2 integrations require no migrations.

---

## 6. Strategic Sequencing — First 90 Days Post-Hackathon (revised)

| Week | Integration | Why |
|---|---|---|
| 1–2 | **Inbound email Rx forwarding** ⭐ | Single biggest adoption unlock for the validated micro-lab segment — lab onboards 100 dentists with zero dentist behavior change |
| 3–4 | **Email + magic-link notifications** | Drives portal engagement; closes the clarification loop without requiring the dentist to log in |
| 5–6 | **Shippo/EasyPost shipping labels** | Highest "delight per hour" integration; demos beautifully |
| 7–8 | **3Shape Unite + Medit Link scanner APIs** | Removes biggest manual-upload pain for mid-market+ labs |
| 9–10 | **QuickBooks Online API** | Removes the #1 objection from lab owners ("but we use QuickBooks") |
| 11–12 | **Stripe Connect onboarding** | Unlocks take-rate revenue model |

---

## 7. Three Strategic Principles Embedded Above

1. **Never compete with CAD.** exocad and 3Shape have decades of moat. We become their best friend by feeding them clean structured cases AND by giving labs a structured way to accept dentist-sent CAD files (Quote 27 differentiator).

2. **Never replace QuickBooks.** Lab owners' accountants will block any LMS that tries. We sync — and the accountant becomes our champion.

3. **Always own the dentist relationship.** The dentist portal is the network. Free seats for dentists. White-labeled per lab. In year 3, dentists pull labs onto LabOS rather than the other way around.

---

## 8. TL;DR Answer for the Demo (refined)

When a judge asks *"how does this integrate with the lab's existing scanner / CAD / QuickBooks?"* — the answer is:

> *"Most independent labs aren't running named LMS software at all — they're on paper, Excel, and email. So for our primary segment we're not integrating, we're filling the gap. For mid-market labs that DO run software, we sit in the operations layer between the dentist's intake and the lab's CAD station. v1 ships with manual STL upload as the universal fallback. v1.5 ships inbound email Rx forwarding — a single forwarding address that lets a lab onboard 100 dentists in a week. v2 ships native integrations with 3Shape Unite, Medit Link, exocad project files, QuickBooks Online, and Shippo. The schema is built for it from day one — no migrations needed when integrations land."*

That answer wins the integration question every time.
