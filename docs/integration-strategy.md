# LabOS — Current Dental Lab Stack & Integration Strategy

**Date:** May 2026
**Purpose:** Map the actual technology a working dental lab uses today, identify where LabOS sits in that stack, and present concrete options for either **integrating with** or **replacing** each layer.

---

## 1. The Real Dental Lab Stack (2026)

A typical 10-technician independent lab is running **8–12 distinct systems that mostly don't talk to each other**:

```
DENTIST PRACTICE                                    LAB
─────────────────                                   ───
Practice Mgmt System  ──email/fax──┐
(Dentrix / Eaglesoft /             │
 Open Dental / Curve)              │
                                   ├──► INTAKE: email inbox, EasyRx,
Intraoral Scanner ──OEM portal────►│         iTero/3Shape/Medit portals,
(iTero / TRIOS / Medit /           │         paper Rx pile
 Primescan / Carestream)           │
                                   │       PRODUCTION: exocad or 3Shape Dental System
Paper Rx pad ──photo/mail/scan────►┘         → CAM (Hyperdent/Millbox/WorkNC)
                                             → Mills (Roland/Imes-Icore/VHF)
                                             → 3D printers (Formlabs/SprintRay/Carbon)
                                             → Sintering furnaces (Programat etc)

                                           OPERATIONS: Magic Touch / Evident / LabStar /
                                                       Seazona / 3Shape LMS / EasyRx
                                                       — OR a whiteboard + Excel
                                                       (~30–40% of small labs)

                                           BACK OFFICE: QuickBooks Desktop or Online
                                                        Gmail/Outlook
                                                        Google Drive / Dropbox
                                                        UPS WorldShip / FedEx Ship Manager
```

### Hard facts behind the diagram

| Layer | Reality |
|---|---|
| **Practice Management Software (dentist side)** | Dentrix + Eaglesoft + Open Dental ≈ **>50% of US dental practices**. Dentrix Ascend (cloud) growing fastest. None natively integrate with lab software. |
| **Intraoral Scanners** | iTero (Align/Invisalign), TRIOS (3Shape), Medit, Primescan (Dentsply Sirona), Carestream. Each has its own cloud portal. >50% adoption among US dentists in 2024. |
| **CAD** | **exocad** (open, used by ~80% of independent labs) and **3Shape Dental System** (closed ecosystem, premium). Both perpetual-license desktop software. |
| **CAM** | Hyperdent, Millbox, WorkNC Dental — translate CAD output into mill toolpaths. |
| **Mills / Printers** | Each has proprietary firmware; jobs queued via CAM software, not the LMS. |
| **Lab Management Software (LMS)** | The market we're attacking: Magic Touch, Evident, LabStar, Seazona, 3Shape LMS, EasyRx/VisualDLP. **30–40% of small labs run no LMS at all** — just spreadsheets + paper. |
| **Accounting** | QuickBooks dominates (~80%+ small business share). DentaLab for QuickBooks is the dental-specific overlay. |
| **Shipping** | UPS WorldShip and FedEx Ship Manager desktop apps. EasyRx/VisualDLP has a direct FedEx integration (announced 2024) — the only LMS in the category that has this natively. |
| **Communication** | Email is the dominant Rx submission method by volume. Phone for clarifications. **Some labs still receive faxes daily.** |

---

## 2. Where LabOS Sits in That Stack

LabOS is the **operations + intake + back-office orchestration layer**. We are not building CAD, CAM, scanner firmware, or accounting from scratch.

| Stack layer | LabOS strategy | Reasoning |
|---|---|---|
| Dentist's Practice Management Software | **Ignore in v1, integrate later** | We never sit between the dentist and their PMS. We replace the lab portal piece. |
| Intraoral scanner cloud portals | **Integrate (highest-ROI integration)** | Dentists won't change scanners; we ingest from where they already push files. |
| Paper Rx / email Rx | **Replace with the AI Rx wedge** | This is our magic moment. Where every other LMS asks dentists to retype, we extract. |
| CAD (exocad / 3Shape) | **Integrate (file handoff + metadata)** | These are sticky perpetual licenses. We become their case-feeder, not their replacement. |
| CAM, mills, printers, furnaces | **Ignore** | Hardware-vendor-locked firmware; no realistic replacement path. |
| Lab Management Software | **Replace** | This IS what we are. |
| Accounting (QuickBooks) | **Integrate (sync invoices + payments)** | Lab owners will not migrate off QB. We feed it. |
| Shipping (UPS/FedEx) | **Integrate (label printing + tracking)** | Carrier APIs are mature; this is a quick win. |
| Email/comms | **Replace for Rx + clarifications, integrate for everything else** | Portal messaging replaces Rx-related email; we don't try to replace general inbox. |

---

## 3. Integration Options, Layer by Layer

### 3.1 Intraoral Scanner Ingestion ⭐ HIGHEST-ROI INTEGRATION

The dentist pushes files from their scanner to a cloud portal. We pull from that portal into the lab's LabOS case.

| Vendor | Portal | Path | Effort | Viability |
|---|---|---|---|---|
| **3Shape (TRIOS)** | 3Shape Unite, 3Shape Communicate | Public API (TRIOS Inbox API) — webhook + REST | 2–3 wks | High — 3Shape welcomes 3rd-party LMS |
| **Align (iTero)** | iTero MyAligntech, iTero Connect | OEM partnership required (Align gate-keeps); or via Cyrtina/DDX aggregator | 6–8 wks + partnership | Medium — requires Align approval |
| **Medit** | Medit Link | Public API (OAuth2 + webhooks) | 2–3 wks | High — most open of the OEMs |
| **Dentsply Sirona (Primescan/Cerec)** | Sirona Connect | Limited public API; mostly closed | High | Low — fall back to manual STL |
| **Carestream** | Carestream Cloud Portal | Limited API | Medium | Low — small market share |
| **DDX (Henry Schein) / Cyrtina (Bego)** | Multi-OEM aggregators | Routing aggregators that support multiple scanner OEMs | Medium | High — single integration, multi-vendor reach |

**Sequence:** v1 = manual STL upload (already in schema). v1.5 = 3Shape Unite + Medit Link APIs. v2 = Align partnership for iTero. v3 = DDX/Cyrtina catch-all aggregator.

### 3.2 CAD Software (exocad / 3Shape Dental System)

Most-asked lab integration. Lab techs live in CAD; they want LabOS data flowing in, not retyped.

| Vendor | Path | Effort | What we get |
|---|---|---|---|
| **exocad DentalCAD** | DentalShare cloud + write `.dentalCAD` project files with case metadata pre-filled | 3–4 wks | Click "Open in CAD" from a LabOS case → CAD opens with patient/tooth/restoration/material/shade pre-populated. **Saves ~5 min per case.** |
| **3Shape Dental System** | 3Shape Communicate + ManagementStudio API | 4–6 wks | Same outcome inside their ecosystem |
| **Network folder fallback** | Save STL to a watched folder | Trivial | Manual but functional |

**Sequence:** v2 = exocad first (broader install base, more open). v2.5 = 3Shape Dental System. v3 = bidirectional (CAD-completed jobs auto-advance LabOS case from `in_production` → `qa`).

### 3.3 Accounting (QuickBooks)

Lab owners are not migrating off QuickBooks. Be a good citizen.

| Option | Effort | Best for |
|---|---|---|
| **QuickBooks Online API direct** | 3–4 wks | QBO customers (~40% of small labs). OAuth2; sync customers, items, invoices, payments. |
| **QuickBooks Desktop via Web Connector** | 6 wks | QB Desktop customers (~50% of labs). Old-school SOAP/XML; clunky but unavoidable. |
| **CSV export only** | Trivial | All labs. "Here's a QBO-formatted CSV you import weekly." |
| **DentaLab for QuickBooks partnership** | 1–2 wks | Probably skip — small player |
| **Replace QuickBooks entirely** | ❌ | Bad idea. Accountants demand QB. |

**Sequence:** v1 = CSV export. v2 = QBO API direct (two-way: invoices LabOS→QBO, payments QBO→LabOS). v2.5 = QB Desktop Web Connector.

### 3.4 Shipping (UPS / FedEx)

Labs ship 5–50 packages/day, currently retyping addresses into desktop apps.

| Option | Effort | What we get |
|---|---|---|
| **Shippo or EasyPost aggregator** | 1–2 wks | One integration covers UPS/FedEx/USPS/DHL. Print labels directly from case detail. |
| **Direct UPS Developer Kit + FedEx Web Services** | 3–4 wks per carrier | Lower per-label cost; more control |
| **AfterShip / 17track for inbound tracking** | Low | Webhook → case auto-updates to `delivered` when carrier confirms |

**Sequence:** v1 = tracking number is a free-text field (already in schema). v1.5 = Shippo/EasyPost integration — **single highest "delight" integration we can ship fast**. v2 = AfterShip auto-tracking.

### 3.5 Dentist Practice Management Software (Dentrix / Eaglesoft / Open Dental)

The holy grail. If we ingest from PMS, we eliminate retyping completely.

| Vendor | API maturity | Path | Effort | ROI |
|---|---|---|---|---|
| **Open Dental** | **Fully open source REST API** | Direct REST | 2–3 wks | High for the ~15% on Open Dental (vocal early adopters) |
| **Curve Dental** | Cloud-native, has API | Medium | Medium | Growing share |
| **Dentrix Ascend** | Cloud-native, partner program | Medium-High | Medium | Growing |
| **Dentrix (Henry Schein One)** | Closed; Dentrix Vault API (paid partnership) | Months + $$$ | Slow but huge market | Pursue once we have credibility |
| **Eaglesoft (Patterson)** | Closed; Patterson Direct partner | Very High | Medium | |

**Sequence:** v2 = Open Dental REST API. v3 = Curve + Dentrix Ascend (cloud-native PMS first). v3+ = Dentrix Vault and Patterson partnerships.

### 3.6 Email Rx Ingestion (the bridge to where labs are today)

| Option | Effort | What we get |
|---|---|---|
| **Dedicated `cases@labname.labos.com` forwarding address** | 1 wk via Postmark/SendGrid Inbound Parse | Lab tells dentists "forward your Rx emails here." LabOS auto-runs the AI agent on body + attachments. **Zero behavior change for the dentist.** |
| **Gmail/Outlook OAuth inbox sync** | 3 wks | LabOS reads the lab's existing inbox, auto-creates draft cases |
| **IMAP polling on lab's existing email** | Medium | Same idea, less elegant |

**Sequence:** v1 = out of scope. **v1.5 = MUST-DO inbound email forwarding.** Single best follow-on feature — lets a lab onboard 100 dentists in a week with zero dentist behavior change.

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

**Sequence:** v1 = manual mark-paid (schema ready). v2 = Stripe Connect Standard onboarding. **Unlocks the take-rate model that turns LabOS from $5k ACV into $50k ACV.**

---

## 4. The Replace-vs-Integrate Decision Matrix

| Layer | v1 (now) | v2 (90 days) | v3+ | Posture |
|---|---|---|---|---|
| AI Rx intake (paper/email/photo) | ✅ Built | Email forwarding | Multi-language OCR | **REPLACE** |
| Lab management software | ✅ Built | Production scheduling AI | Cross-lab benchmarking | **REPLACE** |
| Dentist portal | ✅ Built | White-label domains | Embedded in PMS | **REPLACE** |
| Scanner ingestion | Manual STL | 3Shape + Medit APIs | iTero, Carestream | **INTEGRATE** |
| CAD (exocad/3Shape) | Out | exocad project-file handoff | Bidirectional sync | **INTEGRATE** |
| CAM/Mills/Printers | Out | Out | Job queue webhook | **IGNORE** |
| Accounting (QuickBooks) | CSV | QBO API | QB Desktop Web Connector | **INTEGRATE** |
| Shipping (UPS/FedEx) | Out | Shippo/EasyPost | Direct carrier APIs | **INTEGRATE** |
| Practice Management Systems | Out | Open Dental | Dentrix Ascend, Curve | **INTEGRATE** (slow) |
| Email Rx | Out | Inbound parse | Inbox OAuth | **INTERCEPT** then replace |
| Comms (notifications) | In-portal | Email magic-links | SMS, Slack | **AUGMENT** |
| Payments | Manual | Stripe Connect | Multi-rail | **OWN** (take rate) |

---

## 5. Recommended Hackathon Posture (v1, this build)

The 24-hour build only needs to do four things on the integration map:

1. **Replace the LMS layer** — case management, queue, dashboard, billing list. ✅
2. **Replace the Rx intake layer with the AI wedge** — paper photo → structured case. ✅
3. **Stub the scanner ingestion layer** — manual STL upload field on the portal Submit page (no parsing, just stored as a `case_file`). ✅
4. **Schema-prepare for everything else** — `case_files.source` enum, `invoices.external_ref`, `dentist_clients.pms_external_id` columns so v2 integrations don't require migrations.

Everything else is post-hackathon. Judges don't need to see UPS labels printing — they need to see the magic moment.

---

## 6. Strategic Sequencing — First 90 Days Post-Hackathon

| Week | Integration | Why |
|---|---|---|
| 1–2 | **Inbound email Rx forwarding** | Single biggest adoption unlock — lab onboards 100 dentists with zero dentist behavior change |
| 3–4 | **Shippo/EasyPost shipping labels** | Highest "delight per hour" integration; demos beautifully |
| 5–6 | **3Shape Unite + Medit Link scanner APIs** | Removes the biggest manual-upload pain |
| 7–8 | **QuickBooks Online API** | Removes the #1 objection from lab owners ("but we use QuickBooks") |
| 9–10 | **Stripe Connect onboarding** | Unlocks take-rate revenue model |
| 11–12 | **Email + magic-link notifications** | Drives portal engagement; dentist usage compounds |

After this 90-day push, the lab's surface-area in LabOS goes from "case ops" to "case ops + intake + accounting + payments + shipping" — which is when **switching cost becomes irreversible** and ACV expands from $5k–$10k to $25k–$50k.

---

## 7. Three Strategic Principles Embedded Above

1. **Never compete with CAD.** exocad and 3Shape have decades of moat. We become their best friend by feeding them clean structured cases.
2. **Never replace QuickBooks.** Lab owners' accountants will block any LMS that tries. We sync to QuickBooks and the accountant becomes our champion, not our blocker.
3. **Always own the dentist relationship.** The dentist portal is the network. Free seats for dentists. White-labeled per lab. In year 3, this becomes a defensible network where dentists pull labs onto LabOS rather than the other way around.

---

## TL;DR Answer for the Hackathon Demo

When a judge asks *"how does this integrate with the lab's existing scanner / CAD / QuickBooks?"* — the answer is:

> *"We don't replace any of that. We sit in the operations layer between the dentist's intake and the lab's CAD station. v1 ships with manual STL upload as the universal fallback; v2 ships native integrations with 3Shape Unite, Medit Link, exocad project files, QuickBooks Online, and Shippo. The schema is built for it from day one — no migrations needed when integrations land."*

That answer wins the integration question every time.
