import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import {
  db,
  pool,
  labsTable,
  usersTable,
  dentistClientsTable,
  dentistPreferencesTable,
  productsTable,
  casesTable,
  toothRecordsTable,
  caseFilesTable,
  prescriptionsTable,
  stageEventsTable,
  caseOutcomesTable,
  caseMessagesTable,
  invoicesTable,
  auditLogTable,
  labSlaConfigTable,
  DEFAULT_SLA_CONFIG,
  type InvoiceLineItem,
  type AppliedPreference,
} from "@workspace/db";

const HASH = bcrypt.hashSync("demo", 10);
const D = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);

type SeedTooth = {
  fdi: number;
  type: string;
  shade: string;
  margin?: string | null;
};

type SeedCase = {
  caseNumber: string;
  dentistKey: string;
  productKey: string;
  patient: string;
  stage: string;
  techKey?: string | null;
  due: number;
  submittedDaysAgo?: number;
  shippedDaysAgo?: number | null;
  isRemake?: boolean;
  parentCaseNumber?: string;
  remakeReason?: string;
  remakeReasonNote?: string | null;
  priority?: string;
  notes?: string | null;
  teeth: SeedTooth[];
  rx?: {
    confidence: number;
    aiStatus: string;
    missing?: string[];
    ambiguities?: string[];
    appliedPreferences?: AppliedPreference[];
    clarificationDraft?: string | null;
    clarificationSentDaysAgo?: number | null;
  };
  outcome?: {
    outcome:
      | "seated_well"
      | "minor_adjustment"
      | "did_not_fit"
      | "not_yet_seated";
    notes?: string | null;
    daysAgo: number;
  };
  messages?: Array<{
    senderKey: string;
    body: string;
    isClarif?: boolean;
    daysAgo: number;
  }>;
};

const PRODUCTS: Array<{
  key: string;
  name: string;
  category: string;
  material: string;
  defaultTurnaroundDays: number;
  basePrice: number;
}> = [
  {
    key: "zirconia-crown",
    name: "Zirconia Crown",
    category: "Crown",
    material: "Zirconia (BruxZir)",
    defaultTurnaroundDays: 7,
    basePrice: 189,
  },
  {
    key: "emax-crown",
    name: "e.max Crown",
    category: "Crown",
    material: "Lithium Disilicate",
    defaultTurnaroundDays: 7,
    basePrice: 215,
  },
  {
    key: "pfm-crown",
    name: "PFM Crown",
    category: "Crown",
    material: "Porcelain-Fused-to-Metal",
    defaultTurnaroundDays: 8,
    basePrice: 175,
  },
  {
    key: "zirconia-bridge",
    name: "Zirconia 3-Unit Bridge",
    category: "Bridge",
    material: "Zirconia",
    defaultTurnaroundDays: 10,
    basePrice: 520,
  },
  {
    key: "veneer",
    name: "Porcelain Veneer",
    category: "Veneer",
    material: "Pressed Lithium Disilicate",
    defaultTurnaroundDays: 9,
    basePrice: 245,
  },
  {
    key: "implant-crown",
    name: "Implant Crown (Screw-Retained)",
    category: "Implant",
    material: "Zirconia on Ti-Base",
    defaultTurnaroundDays: 12,
    basePrice: 395,
  },
  {
    key: "night-guard",
    name: "Night Guard",
    category: "Appliance",
    material: "Hard Acrylic",
    defaultTurnaroundDays: 5,
    basePrice: 95,
  },
];

const STAFF: Array<{
  key: string;
  email: string;
  name: string;
  role: "lab_admin" | "technician";
  specialties: string[];
}> = [
  {
    key: "sarah",
    email: "admin@precisionlab.com",
    name: "Sarah Chen",
    role: "lab_admin",
    specialties: ["Operations", "Implant Cases"],
  },
  {
    key: "mei",
    email: "tech@precisionlab.com",
    name: "Mei Tanaka",
    role: "technician",
    specialties: ["Anterior Esthetics", "Layering", "Veneers"],
  },
  {
    key: "diego",
    email: "diego@precisionlab.com",
    name: "Diego Alvarez",
    role: "technician",
    specialties: ["CAD Design", "Implants", "Bridges"],
  },
  {
    key: "priya",
    email: "priya@precisionlab.com",
    name: "Priya Krishnan",
    role: "technician",
    specialties: ["Posterior Crowns", "Quality Control"],
  },
];

const DENTISTS: Array<{
  key: string;
  practice: string;
  dentist: string;
  email: string;
  phone: string;
  preferences: string | null;
  acceptsCad: boolean;
  paymentTerms: string;
}> = [
  {
    key: "reynolds",
    practice: "Reynolds Family Dentistry",
    dentist: "Dr. Marcus Reynolds",
    email: "reynolds@reynoldsdental.com",
    phone: "(415) 555-0142",
    preferences:
      "Prefers slightly opaque incisal edge on anteriors. Always sends full upper + lower scans.",
    acceptsCad: true,
    paymentTerms: "net30",
  },
  {
    key: "patel",
    practice: "Patel Smiles",
    dentist: "Dr. Anjali Patel",
    email: "anjali@patelsmiles.com",
    phone: "(510) 555-0188",
    preferences:
      "Margin preference: heavy chamfer. Often forgets to specify shade for posterior — default to A2 unless stated.",
    acceptsCad: false,
    paymentTerms: "net15",
  },
  {
    key: "okafor",
    practice: "Okafor Dental Studio",
    dentist: "Dr. Chinwe Okafor",
    email: "chinwe@okafordental.com",
    phone: "(415) 555-0173",
    preferences: "All-zirconia preferred for posteriors. No PFM.",
    acceptsCad: true,
    paymentTerms: "net30",
  },
  {
    key: "blum",
    practice: "Berkeley Hills Dental",
    dentist: "Dr. Hannah Blum",
    email: "hannah@berkeleyhillsdental.com",
    phone: "(510) 555-0150",
    preferences: null,
    acceptsCad: false,
    paymentTerms: "net30",
  },
  {
    key: "santos",
    practice: "Mission Bay Dental Group",
    dentist: "Dr. Rafael Santos",
    email: "rafael@missionbaydental.com",
    phone: "(415) 555-0119",
    preferences:
      "Implant-heavy practice. Always asks for screw-retained when possible.",
    acceptsCad: true,
    paymentTerms: "net15",
  },
  {
    key: "kim",
    practice: "Kim Family Dental",
    dentist: "Dr. James Kim",
    email: "kim@kimfamilydental.com",
    phone: "(408) 555-0166",
    preferences: "Conservative reductions. Sends bite registration with every case.",
    acceptsCad: true,
    paymentTerms: "net30",
  },
  {
    key: "schmidt",
    practice: "Schmidt Pediatric Dental",
    dentist: "Dr. Lena Schmidt",
    email: "schmidt@schmidtpediatric.com",
    phone: "(650) 555-0124",
    preferences: "Mostly pediatric stainless steel crowns and space maintainers.",
    acceptsCad: false,
    paymentTerms: "net15",
  },
  {
    key: "williams",
    practice: "Williams General Dentistry",
    dentist: "Dr. Olivia Williams",
    email: "williams@williamsdental.com",
    phone: "(415) 555-0181",
    preferences: null,
    acceptsCad: false,
    paymentTerms: "net30",
  },
];

const PREFERENCES_BY_DENTIST: Record<
  string,
  Array<{ category: string; rule: string; appliesTo?: { restorationType?: string } | null }>
> = {
  reynolds: [
    { category: "general note", rule: "Prefers slightly opaque incisal edge on anteriors — note for all anterior restorations" },
    { category: "general note", rule: "Always sends full upper + lower scans — expect complete arch data" },
  ],
  patel: [
    { category: "shade", rule: "Default to A2 for posterior crowns if shade not specified", appliesTo: { restorationType: "crown" } },
    { category: "margin design", rule: "Heavy chamfer on all margins" },
    { category: "general note", rule: "Often forgets to specify shade for posteriors — always verify or apply A2 default" },
  ],
  okafor: [
    { category: "material", rule: "All-zirconia preferred for posteriors — do not substitute PFM" },
    { category: "general note", rule: "Implant-heavy practice — confirm screw-retained vs cement-retained on every implant case" },
  ],
  santos: [
    { category: "general note", rule: "Implant-heavy practice — always ask for screw-retained when possible" },
    { category: "contact tightness", rule: "Heavy proximal contacts preferred on all posterior restorations" },
  ],
};

function buildCases(prefIdMap: Map<string, number>): SeedCase[] {
  const getPrefId = (dentistKey: string, categoryStart: string): number => {
    for (const [k, v] of prefIdMap.entries()) {
      if (k.startsWith(`${dentistKey}:${categoryStart}`)) return v;
    }
    return 0;
  };
  return [
    // 1. Reynolds — AT RISK: in production 6 days (target: 4), due in 1 day
    {
      caseNumber: "PDL-2026-1042",
      dentistKey: "reynolds",
      productKey: "zirconia-crown",
      patient: "J.D.",
      stage: "in_production",
      techKey: "diego",
      due: 1,
      submittedDaysAgo: 6,
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A2" }],
      rx: { confidence: 0.94, aiStatus: "extracted" },
    },
    // 2. Reynolds — AT RISK: in qa 1 day remaining (≤25% of 7d Crown SLA)
    {
      caseNumber: "PDL-2026-1043",
      dentistKey: "reynolds",
      productKey: "emax-crown",
      patient: "K.B.",
      stage: "qa",
      techKey: "mei",
      due: 1,
      submittedDaysAgo: 5,
      teeth: [
        { fdi: 11, type: "e.max Crown", shade: "B1", margin: "Chamfer" },
      ],
      rx: { confidence: 0.91, aiStatus: "extracted" },
    },
    // 3. Reynolds — shipped, awaiting outcome
    {
      caseNumber: "PDL-2026-1031",
      dentistKey: "reynolds",
      productKey: "zirconia-crown",
      patient: "L.M.",
      stage: "shipped",
      techKey: "priya",
      due: -1,
      submittedDaysAgo: 9,
      shippedDaysAgo: 1,
      teeth: [{ fdi: 46, type: "Zirconia Crown", shade: "A3" }],
      rx: { confidence: 0.96, aiStatus: "extracted" },
    },
    // 4. Reynolds — shipped + seated_well outcome
    {
      caseNumber: "PDL-2026-1019",
      dentistKey: "reynolds",
      productKey: "emax-crown",
      patient: "S.R.",
      stage: "invoiced",
      techKey: "mei",
      due: -8,
      submittedDaysAgo: 18,
      shippedDaysAgo: 9,
      teeth: [
        { fdi: 21, type: "e.max Crown", shade: "A1", margin: "Chamfer" },
      ],
      outcome: {
        outcome: "seated_well",
        notes: "Beautiful margin fit, no adjustment needed.",
        daysAgo: 6,
      },
    },
    // 5. Reynolds — pre-staged AWAITING CLARIFICATION (THE DEMO CASE)
    {
      caseNumber: "PDL-2026-0042",
      dentistKey: "reynolds",
      productKey: "zirconia-bridge",
      patient: "M.R.",
      stage: "awaiting_clarification",
      techKey: null,
      due: 7,
      submittedDaysAgo: 0,
      teeth: [
        { fdi: 14, type: "Zirconia Bridge Abutment", shade: "A2" },
        { fdi: 15, type: "Zirconia Bridge Pontic", shade: "A2" },
        { fdi: 16, type: "Zirconia Bridge Abutment", shade: "A2" },
      ],
      rx: {
        confidence: 0.62,
        aiStatus: "needs_clarification",
        missing: ["margin design", "occlusal contacts"],
        ambiguities: [
          "Shade noted as 'A2/A3' on the Rx — please pick one for the bridge",
          "Margin design not specified — chamfer or shoulder?",
        ],
        clarificationDraft:
          "Hi Dr. Reynolds — quick clarification on the 3-unit zirconia bridge for patient M.R. (teeth 14-16). Two questions before we start CAD: (1) the shade is written as A2/A3 — could you confirm which one? (2) margin design — chamfer or shoulder? Happy to begin as soon as we hear back. Thanks!",
        clarificationSentDaysAgo: null,
      },
      messages: [],
    },
    // 6. Patel — pre-existing clarification message
    {
      caseNumber: "PDL-2026-1047",
      dentistKey: "patel",
      productKey: "veneer",
      patient: "C.W.",
      stage: "in_production",
      techKey: "mei",
      due: 6,
      submittedDaysAgo: 1,
      teeth: [
        { fdi: 11, type: "Veneer", shade: "BL2", margin: "Feather" },
        { fdi: 21, type: "Veneer", shade: "BL2", margin: "Feather" },
      ],
      rx: { confidence: 0.84, aiStatus: "extracted" },
    },
    // 7. Patel — DID NOT FIT (analytics moment)
    {
      caseNumber: "PDL-2026-1014",
      dentistKey: "patel",
      productKey: "pfm-crown",
      patient: "T.H.",
      stage: "invoiced",
      techKey: "priya",
      due: -12,
      submittedDaysAgo: 22,
      shippedDaysAgo: 14,
      teeth: [{ fdi: 26, type: "PFM Crown", shade: "A3" }],
      outcome: {
        outcome: "did_not_fit",
        notes:
          "Margin opened on the mesial. Adjusting won't get there — need to remake.",
        daysAgo: 11,
      },
    },
    // 8. Patel — remake of #7
    {
      caseNumber: "PDL-2026-1015",
      dentistKey: "patel",
      productKey: "pfm-crown",
      patient: "T.H.",
      stage: "shipped",
      techKey: "diego",
      due: -3,
      submittedDaysAgo: 10,
      shippedDaysAgo: 3,
      isRemake: true,
      parentCaseNumber: "PDL-2026-1014",
      remakeReason: "open_margin",
      priority: "rescue",
      teeth: [{ fdi: 26, type: "PFM Crown", shade: "A3" }],
    },
    // 9. Patel — minor adjust outcome
    {
      caseNumber: "PDL-2026-1027",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "B.K.",
      stage: "invoiced",
      techKey: "diego",
      due: -6,
      submittedDaysAgo: 14,
      shippedDaysAgo: 7,
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A2" }],
      outcome: {
        outcome: "minor_adjustment",
        notes: "Slight occlusal adjustment, ~30 sec chairside. Patient happy.",
        daysAgo: 5,
      },
    },
    // 10. Okafor — design
    {
      caseNumber: "PDL-2026-1048",
      dentistKey: "okafor",
      productKey: "zirconia-crown",
      patient: "N.O.",
      stage: "in_production",
      techKey: "diego",
      due: 5,
      submittedDaysAgo: 1,
      teeth: [{ fdi: 47, type: "Zirconia Crown", shade: "A3.5" }],
      rx: { confidence: 0.93, aiStatus: "extracted" },
    },
    // 11. Okafor — AT RISK: in production 8 days (target: 4), due in 2 days
    {
      caseNumber: "PDL-2026-1044",
      dentistKey: "okafor",
      productKey: "zirconia-crown",
      patient: "F.A.",
      stage: "in_production",
      techKey: "priya",
      due: 2,
      submittedDaysAgo: 8,
      teeth: [{ fdi: 16, type: "Zirconia Crown", shade: "A2" }],
      rx: { confidence: 0.92, aiStatus: "extracted" },
    },
    // 12. Okafor — OVERDUE: in qa, due 3 days ago
    {
      caseNumber: "PDL-2026-1045",
      dentistKey: "okafor",
      productKey: "implant-crown",
      patient: "K.D.",
      stage: "qa",
      techKey: "diego",
      due: -3,
      submittedDaysAgo: 14,
      teeth: [{ fdi: 36, type: "Implant Crown SR", shade: "A3" }],
      rx: { confidence: 0.95, aiStatus: "extracted" },
    },
    // 13. Okafor — shipped + outcome
    {
      caseNumber: "PDL-2026-1022",
      dentistKey: "okafor",
      productKey: "zirconia-crown",
      patient: "G.M.",
      stage: "invoiced",
      techKey: "diego",
      due: -7,
      submittedDaysAgo: 16,
      shippedDaysAgo: 8,
      teeth: [{ fdi: 17, type: "Zirconia Crown", shade: "A3" }],
      outcome: { outcome: "seated_well", daysAgo: 5 },
    },
    // 14. Blum — new
    {
      caseNumber: "PDL-2026-1050",
      dentistKey: "blum",
      productKey: "night-guard",
      patient: "R.E.",
      stage: "received",
      techKey: null,
      due: 4,
      submittedDaysAgo: 0,
      teeth: [],
      rx: { confidence: 0.88, aiStatus: "extracted" },
    },
    // 15. Blum — design
    {
      caseNumber: "PDL-2026-1046",
      dentistKey: "blum",
      productKey: "emax-crown",
      patient: "P.L.",
      stage: "in_production",
      techKey: "mei",
      due: 5,
      submittedDaysAgo: 2,
      teeth: [
        { fdi: 13, type: "e.max Crown", shade: "A2", margin: "Chamfer" },
      ],
      rx: { confidence: 0.9, aiStatus: "extracted" },
    },
    // 16. Blum — shipped today
    {
      caseNumber: "PDL-2026-1038",
      dentistKey: "blum",
      productKey: "zirconia-crown",
      patient: "H.W.",
      stage: "shipped",
      techKey: "priya",
      due: 0,
      submittedDaysAgo: 7,
      shippedDaysAgo: 0,
      teeth: [{ fdi: 27, type: "Zirconia Crown", shade: "A3" }],
    },
    // 17. Blum — outcome (seated)
    {
      caseNumber: "PDL-2026-1024",
      dentistKey: "blum",
      productKey: "zirconia-crown",
      patient: "I.J.",
      stage: "invoiced",
      techKey: "diego",
      due: -10,
      submittedDaysAgo: 19,
      shippedDaysAgo: 10,
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A3" }],
      outcome: { outcome: "seated_well", daysAgo: 7 },
    },
    // 18. Santos — implant in production
    {
      caseNumber: "PDL-2026-1049",
      dentistKey: "santos",
      productKey: "implant-crown",
      patient: "V.P.",
      stage: "in_production",
      techKey: "diego",
      due: 6,
      submittedDaysAgo: 4,
      teeth: [{ fdi: 46, type: "Implant Crown SR", shade: "A2" }],
      rx: { confidence: 0.94, aiStatus: "extracted" },
    },
    // 19. Santos — design
    {
      caseNumber: "PDL-2026-1041",
      dentistKey: "santos",
      productKey: "implant-crown",
      patient: "Q.S.",
      stage: "in_production",
      techKey: "diego",
      due: 8,
      submittedDaysAgo: 1,
      teeth: [{ fdi: 26, type: "Implant Crown SR", shade: "A3" }],
      rx: { confidence: 0.92, aiStatus: "extracted" },
    },
    // 20. Santos — AT RISK: qa, 1 day left (≤25% of 10d Bridge SLA = 2.5d)
    {
      caseNumber: "PDL-2026-1040",
      dentistKey: "santos",
      productKey: "zirconia-bridge",
      patient: "X.Y.",
      stage: "qa",
      techKey: "priya",
      due: 1,
      submittedDaysAgo: 9,
      teeth: [
        { fdi: 24, type: "Bridge Abutment", shade: "A2" },
        { fdi: 25, type: "Bridge Pontic", shade: "A2" },
        { fdi: 26, type: "Bridge Abutment", shade: "A2" },
      ],
    },
    // 21. Santos — shipped
    {
      caseNumber: "PDL-2026-1037",
      dentistKey: "santos",
      productKey: "implant-crown",
      patient: "Z.W.",
      stage: "shipped",
      techKey: "diego",
      due: -2,
      submittedDaysAgo: 11,
      shippedDaysAgo: 2,
      teeth: [{ fdi: 16, type: "Implant Crown SR", shade: "A3" }],
    },
    // 22. Santos — outcome seated
    {
      caseNumber: "PDL-2026-1023",
      dentistKey: "santos",
      productKey: "implant-crown",
      patient: "U.T.",
      stage: "invoiced",
      techKey: "diego",
      due: -10,
      submittedDaysAgo: 20,
      shippedDaysAgo: 10,
      teeth: [{ fdi: 36, type: "Implant Crown SR", shade: "A2" }],
      outcome: { outcome: "seated_well", daysAgo: 6 },
    },
    // 23. Reynolds — new (today)
    {
      caseNumber: "PDL-2026-1052",
      dentistKey: "reynolds",
      productKey: "zirconia-crown",
      patient: "E.F.",
      stage: "received",
      techKey: null,
      due: 7,
      submittedDaysAgo: 0,
      teeth: [{ fdi: 14, type: "Zirconia Crown", shade: "A2" }],
      rx: { confidence: 0.93, aiStatus: "extracted" },
    },
    // 24. Patel — new today (rush)
    {
      caseNumber: "PDL-2026-1053",
      dentistKey: "patel",
      productKey: "emax-crown",
      patient: "Y.G.",
      stage: "received",
      techKey: null,
      due: 3,
      submittedDaysAgo: 0,
      priority: "rush",
      teeth: [{ fdi: 11, type: "e.max Crown", shade: "A1" }],
      rx: { confidence: 0.91, aiStatus: "extracted" },
    },
    // 25. Patel — OVERDUE: in production, due 2 days ago
    {
      caseNumber: "PDL-2026-1036",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "O.P.",
      stage: "in_production",
      techKey: "priya",
      due: -2,
      submittedDaysAgo: 8,
      teeth: [{ fdi: 47, type: "Zirconia Crown", shade: "A3" }],
    },
    // 25b. Patel — historical remake (open contact, pushes remake rate to ~22%)
    {
      caseNumber: "PDL-2026-1008",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "L.K.",
      stage: "invoiced",
      techKey: "diego",
      due: -25,
      submittedDaysAgo: 35,
      shippedDaysAgo: 26,
      isRemake: true,
      remakeReason: "open_contact",
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A3" }],
    },
    // 25c. Patel — historical seated outcome
    {
      caseNumber: "PDL-2026-1009",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "S.M.",
      stage: "invoiced",
      techKey: "priya",
      due: -28,
      submittedDaysAgo: 38,
      shippedDaysAgo: 30,
      teeth: [{ fdi: 26, type: "Zirconia Crown", shade: "A2" }],
      outcome: { outcome: "seated_well", daysAgo: 24 },
    },
    // 25d. Patel — historical seated outcome
    {
      caseNumber: "PDL-2026-1010",
      dentistKey: "patel",
      productKey: "pfm-crown",
      patient: "K.J.",
      stage: "invoiced",
      techKey: "diego",
      due: -32,
      submittedDaysAgo: 42,
      shippedDaysAgo: 34,
      teeth: [{ fdi: 16, type: "PFM Crown", shade: "A3.5" }],
      outcome: { outcome: "seated_well", daysAgo: 28 },
    },
    // 25e. Patel — parent case for shade_mismatch remake
    {
      caseNumber: "PDL-2026-1060",
      dentistKey: "patel",
      productKey: "emax-crown",
      patient: "T.V.",
      stage: "invoiced",
      techKey: "priya",
      due: -18,
      submittedDaysAgo: 27,
      shippedDaysAgo: 20,
      teeth: [{ fdi: 11, type: "e.max Crown", shade: "A1" }],
    },
    // 25f. Patel — shade_mismatch remake (within 90d)
    {
      caseNumber: "PDL-2026-1061",
      dentistKey: "patel",
      productKey: "emax-crown",
      patient: "T.V.",
      stage: "in_production",
      techKey: "priya",
      due: 3,
      submittedDaysAgo: 22,
      isRemake: true,
      parentCaseNumber: "PDL-2026-1060",
      remakeReason: "shade_mismatch",
      remakeReasonNote: "Shade appears two tones darker than requested A1; please re-characterise",
      priority: "rescue",
      teeth: [{ fdi: 11, type: "e.max Crown", shade: "A1" }],
    },
    // 25g. Patel — parent case for bite_issue remake
    {
      caseNumber: "PDL-2026-1062",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "R.B.",
      stage: "invoiced",
      techKey: "diego",
      due: -24,
      submittedDaysAgo: 34,
      shippedDaysAgo: 26,
      teeth: [{ fdi: 46, type: "Zirconia Crown", shade: "A3" }],
    },
    // 25h. Patel — bite_issue remake (within 90d)
    {
      caseNumber: "PDL-2026-1063",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "R.B.",
      stage: "received",
      techKey: null,
      due: 5,
      submittedDaysAgo: 28,
      isRemake: true,
      parentCaseNumber: "PDL-2026-1062",
      remakeReason: "bite_issue",
      remakeReasonNote: "Heavy in centric occlusion; patient cannot fully close",
      priority: "rescue",
      teeth: [{ fdi: 46, type: "Zirconia Crown", shade: "A3" }],
    },
    // 26. Okafor — overdue
    {
      caseNumber: "PDL-2026-1035",
      dentistKey: "okafor",
      productKey: "veneer",
      patient: "R.U.",
      stage: "in_production",
      techKey: "mei",
      due: -2,
      submittedDaysAgo: 7,
      teeth: [{ fdi: 21, type: "Veneer", shade: "BL3" }],
    },
    // 27. Reynolds — shipped without outcome (ready for fit prompt)
    {
      caseNumber: "PDL-2026-1029",
      dentistKey: "reynolds",
      productKey: "zirconia-crown",
      patient: "A.B.",
      stage: "shipped",
      techKey: "diego",
      due: -2,
      submittedDaysAgo: 10,
      shippedDaysAgo: 2,
      teeth: [{ fdi: 17, type: "Zirconia Crown", shade: "A2" }],
    },
    // 28. Reynolds — older outcome seated
    {
      caseNumber: "PDL-2026-1011",
      dentistKey: "reynolds",
      productKey: "zirconia-crown",
      patient: "M.N.",
      stage: "invoiced",
      techKey: "priya",
      due: -22,
      submittedDaysAgo: 30,
      shippedDaysAgo: 22,
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A2" }],
      outcome: { outcome: "seated_well", daysAgo: 18 },
    },
    // 29. Okafor — outcome seated
    {
      caseNumber: "PDL-2026-1018",
      dentistKey: "okafor",
      productKey: "zirconia-crown",
      patient: "C.D.",
      stage: "invoiced",
      techKey: "diego",
      due: -14,
      submittedDaysAgo: 24,
      shippedDaysAgo: 14,
      teeth: [{ fdi: 26, type: "Zirconia Crown", shade: "A3" }],
      outcome: { outcome: "minor_adjustment", daysAgo: 10 },
    },
    // 30. Blum — design
    {
      caseNumber: "PDL-2026-1054",
      dentistKey: "blum",
      productKey: "night-guard",
      patient: "F.G.",
      stage: "received",
      techKey: null,
      due: 5,
      submittedDaysAgo: 0,
      teeth: [],
    },
    // 31. Reynolds — design
    {
      caseNumber: "PDL-2026-1055",
      dentistKey: "reynolds",
      productKey: "veneer",
      patient: "S.J.",
      stage: "in_production",
      techKey: "mei",
      due: 8,
      submittedDaysAgo: 1,
      teeth: [
        { fdi: 11, type: "Veneer", shade: "B1", margin: "Feather" },
        { fdi: 12, type: "Veneer", shade: "B1", margin: "Feather" },
        { fdi: 21, type: "Veneer", shade: "B1", margin: "Feather" },
        { fdi: 22, type: "Veneer", shade: "B1", margin: "Feather" },
      ],
      rx: { confidence: 0.95, aiStatus: "extracted" },
    },
    // 32. DEMO: Patel — shade prefilled from preference (no shade on Rx → defaulted to A2)
    {
      caseNumber: "PDL-2026-1070",
      dentistKey: "patel",
      productKey: "zirconia-crown",
      patient: "W.L.",
      stage: "in_production",
      techKey: "priya",
      due: 5,
      submittedDaysAgo: 1,
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A2" }],
      rx: {
        confidence: 0.88,
        aiStatus: "extracted",
        missing: [],
        ambiguities: [],
        appliedPreferences: [
          {
            preferenceId: getPrefId("patel", "shade"),
            category: "shade",
            rule: "Default to A2 for posterior crowns if shade not specified",
            action: "prefilled",
            detail: "Shade defaulted to A2 from practice preference (not specified on Rx)",
          },
          {
            preferenceId: getPrefId("patel", "margin design"),
            category: "margin design",
            rule: "Heavy chamfer on all margins",
            action: "prefilled",
            detail: "Margin design noted from practice preference: \"Heavy chamfer on all margins\"",
          },
        ],
      },
    },
    // 33. DEMO: Patel — shade conflict (Rx says BL3 but preference expects A2 for crowns)
    {
      caseNumber: "PDL-2026-1071",
      dentistKey: "patel",
      productKey: "emax-crown",
      patient: "N.H.",
      stage: "awaiting_clarification",
      techKey: null,
      due: 6,
      submittedDaysAgo: 0,
      teeth: [{ fdi: 21, type: "e.max Crown", shade: "BL3" }],
      rx: {
        confidence: 0.74,
        aiStatus: "needs_clarification",
        missing: [],
        ambiguities: [
          `Preference conflict: Rx specifies BL3 but practice rule is "Default to A2 for posterior crowns if shade not specified" — confirm BL3 is intentional for this anterior case`,
        ],
        appliedPreferences: [
          {
            preferenceId: getPrefId("patel", "shade"),
            category: "shade",
            rule: "Default to A2 for posterior crowns if shade not specified",
            action: "conflict",
            detail: "Rx specifies BL3 but practice preference says \"Default to A2 for posterior crowns if shade not specified\"",
          },
        ],
        clarificationDraft:
          "Hi Dr. Patel — quick note on the e.max crown for patient N.H. (tooth #21). The Rx calls for BL3, but your usual preference for crowns is A2 — just confirming BL3 is intentional for this anterior case? Happy to proceed either way. Thanks!",
      },
      messages: [],
    },
  ];
}

export async function runSeed(): Promise<string> {
  // Wipe in dependency order
  await db.delete(auditLogTable);
  await db.delete(invoicesTable);
  await db.delete(caseMessagesTable);
  await db.delete(caseOutcomesTable);
  await db.delete(stageEventsTable);
  await db.delete(prescriptionsTable);
  await db.delete(caseFilesTable);
  await db.delete(toothRecordsTable);
  await db.delete(casesTable);
  await db.delete(productsTable);
  await db.delete(dentistPreferencesTable);
  await db.delete(dentistClientsTable);
  await db.delete(usersTable);
  await db.delete(labsTable);

  const [lab] = await db
    .insert(labsTable)
    .values({
      name: "Precision Dental Lab",
      logoUrl: null,
      shippingCarrier: "FedEx",
      shippingAccountNumber: "510294877",
      returnAddressLine1: "1450 Industrial Way",
      returnAddressLine2: "Suite 220",
      returnCity: "San Leandro",
      returnState: "CA",
      returnZip: "94577",
      returnCountry: "USA",
      returnContactPhone: "(510) 555-0144",
    })
    .returning();

  const staffRows = await db
    .insert(usersTable)
    .values(
      STAFF.map((s) => ({
        labId: lab.id,
        email: s.email,
        passwordHash: HASH,
        name: s.name,
        role: s.role,
        specialties: s.specialties,
      })),
    )
    .returning();
  const staffByKey = new Map<string, (typeof staffRows)[number]>();
  STAFF.forEach((s, i) => staffByKey.set(s.key, staffRows[i]));

  const dentistRows = await db
    .insert(dentistClientsTable)
    .values(
      DENTISTS.map((d, i) => ({
        labId: lab.id,
        practiceName: d.practice,
        dentistName: d.dentist,
        email: d.email,
        phone: d.phone,
        paymentTerms: d.paymentTerms,
        preferences: d.preferences,
        acceptsDentistCad: d.acceptsCad,
        addressLine1: `${100 + i * 25} Main Street`,
        addressLine2: i % 2 === 0 ? `Suite ${100 + i}` : null,
        city: ["Oakland", "Berkeley", "San Francisco", "Alameda", "Hayward", "Fremont", "Daly City", "San Mateo"][i % 8],
        state: "CA",
        zip: ["94601", "94704", "94110", "94501", "94541", "94536", "94014", "94401"][i % 8],
        country: "USA",
      })),
    )
    .returning();
  const dentistByKey = new Map<string, (typeof dentistRows)[number]>();
  DENTISTS.forEach((d, i) => dentistByKey.set(d.key, dentistRows[i]));

  // Seed structured preferences and build a lookup map: "dentistKey:category:rulePrefix" -> id
  const prefIdMap = new Map<string, number>();
  for (const [dentistKey, prefs] of Object.entries(PREFERENCES_BY_DENTIST)) {
    const dentist = dentistByKey.get(dentistKey);
    if (!dentist) continue;
    for (const pref of prefs) {
      const [row] = await db
        .insert(dentistPreferencesTable)
        .values({
          labId: lab.id,
          dentistClientId: dentist.id,
          category: pref.category,
          rule: pref.rule,
          appliesTo: pref.appliesTo ?? null,
        })
        .returning();
      prefIdMap.set(`${dentistKey}:${pref.category}:${pref.rule.slice(0, 20)}`, row.id);
    }
  }

  // Portal users for first two dentists
  for (const d of DENTISTS) {
    const dr = dentistByKey.get(d.key)!;
    const [pu] = await db
      .insert(usersTable)
      .values({
        labId: lab.id,
        email: d.email,
        passwordHash: HASH,
        name: d.dentist,
        role: "dentist",
        dentistClientId: dr.id,
      })
      .returning();
    await db
      .update(dentistClientsTable)
      .set({ dentistUserId: pu.id })
      .where(eq(dentistClientsTable.id, dr.id));
  }

  const productRows = await db
    .insert(productsTable)
    .values(
      PRODUCTS.map((p) => ({
        labId: lab.id,
        name: p.name,
        category: p.category,
        material: p.material,
        defaultTurnaroundDays: p.defaultTurnaroundDays,
        basePrice: String(p.basePrice),
      })),
    )
    .returning();
  const productByKey = new Map<string, (typeof productRows)[number]>();
  PRODUCTS.forEach((p, i) => productByKey.set(p.key, productRows[i]));

  const seedCases = buildCases(prefIdMap);
  const caseByNumber = new Map<string, number>();

  for (const sc of seedCases) {
    const dentist = dentistByKey.get(sc.dentistKey)!;
    const product = productByKey.get(sc.productKey)!;
    const tech = sc.techKey ? staffByKey.get(sc.techKey) : null;
    const submittedAt = D(-(sc.submittedDaysAgo ?? 0));
    const [created] = await db
      .insert(casesTable)
      .values({
        labId: lab.id,
        caseNumber: sc.caseNumber,
        dentistClientId: dentist.id,
        productId: product.id,
        patientInitials: sc.patient,
        stage: sc.stage,
        assignedTechnicianId: tech?.id ?? null,
        dueDate: D(sc.due),
        submittedAt,
        shippedAt:
          sc.shippedDaysAgo !== undefined && sc.shippedDaysAgo !== null
            ? D(-sc.shippedDaysAgo)
            : null,
        isRemake: sc.isRemake ?? false,
        parentCaseId: sc.parentCaseNumber
          ? caseByNumber.get(sc.parentCaseNumber) ?? null
          : null,
        remakeReasonCode: sc.remakeReason ?? null,
        remakeReasonNote: sc.remakeReasonNote ?? null,
        priority: sc.priority ?? "standard",
        notes: sc.notes ?? null,
        intakeMethod:
          seedCases.indexOf(sc) % 3 === 0 ? "physical_ship" : "digital_scan",
      })
      .returning();
    caseByNumber.set(sc.caseNumber, created.id);

    if (sc.teeth.length) {
      await db.insert(toothRecordsTable).values(
        sc.teeth.map((t) => ({
          caseId: created.id,
          toothNumberFdi: t.fdi,
          restorationType: t.type,
          shadeSystem: "Vita Classical",
          shadeCode: t.shade,
          marginDesign: t.margin ?? null,
        })),
      );
    }

    if (sc.rx) {
      await db.insert(prescriptionsTable).values({
        caseId: created.id,
        rawText: null,
        rawImageUrl: null,
        aiStatus: sc.rx.aiStatus,
        aiConfidence: String(sc.rx.confidence),
        missingFields: sc.rx.missing ?? [],
        ambiguities: sc.rx.ambiguities ?? [],
        appliedPreferences: sc.rx.appliedPreferences ?? [],
        clarificationDraft: sc.rx.clarificationDraft ?? null,
        clarificationSentAt:
          sc.rx.clarificationSentDaysAgo !== undefined &&
          sc.rx.clarificationSentDaysAgo !== null
            ? D(-sc.rx.clarificationSentDaysAgo)
            : null,
      });
    }

    // Stage history
    const sarah = staffByKey.get("sarah")!;
    await db.insert(stageEventsTable).values({
      caseId: created.id,
      fromStage: null,
      toStage: "received",
      byUserId: sarah.id,
      at: submittedAt,
      notes: "Case received",
    });
    const stageOrder = [
      "received",
      "in_production",
      "qa",
      "shipped",
      "invoiced",
    ];
    if (sc.stage === "awaiting_clarification") {
      await db.insert(stageEventsTable).values({
        caseId: created.id,
        fromStage: "received",
        toStage: "awaiting_clarification",
        byUserId: sarah.id,
        at: new Date(submittedAt.getTime() + 60 * 60 * 1000),
        notes: "AI flagged low confidence — clarification drafted",
      });
    } else {
      const idx = stageOrder.indexOf(sc.stage);
      for (let i = 1; i <= idx; i++) {
        const at = new Date(
          submittedAt.getTime() + i * 24 * 60 * 60 * 1000,
        );
        await db.insert(stageEventsTable).values({
          caseId: created.id,
          fromStage: stageOrder[i - 1],
          toStage: stageOrder[i],
          byUserId: tech?.id ?? sarah.id,
          at,
          notes: null,
        });
      }
    }

    if (sc.outcome) {
      const reportedAt = D(-sc.outcome.daysAgo);
      await db.insert(caseOutcomesTable).values({
        caseId: created.id,
        outcome: sc.outcome.outcome,
        notes: sc.outcome.notes ?? null,
        reportedByUserId: sarah.id,
        reportedAt,
      });
    }

    if (sc.messages?.length) {
      for (const m of sc.messages) {
        const sender = staffByKey.get(m.senderKey)!;
        await db.insert(caseMessagesTable).values({
          caseId: created.id,
          senderUserId: sender.id,
          senderRole: sender.role,
          body: m.body,
          isClarificationRequest: m.isClarif ?? false,
          at: D(-m.daysAgo),
        });
      }
    }
  }

  // Invoices: 3 per practice (paid, sent, draft)
  const invoiceRows: Array<{
    practice: (typeof DENTISTS)[number];
    status: "draft" | "sent" | "paid" | "overdue";
    cases: string[];
    daysAgo: number;
    paidDaysAgo?: number;
  }> = [
    {
      practice: DENTISTS[0],
      status: "paid",
      cases: ["PDL-2026-1019", "PDL-2026-1011"],
      daysAgo: 35,
      paidDaysAgo: 12,
    },
    {
      practice: DENTISTS[0],
      status: "sent",
      cases: ["PDL-2026-1031", "PDL-2026-1029"],
      daysAgo: 5,
    },
    {
      practice: DENTISTS[1],
      status: "paid",
      cases: ["PDL-2026-1027"],
      daysAgo: 22,
      paidDaysAgo: 8,
    },
    {
      practice: DENTISTS[1],
      status: "overdue",
      cases: ["PDL-2026-1014", "PDL-2026-1015"],
      daysAgo: 35,
    },
    {
      practice: DENTISTS[2],
      status: "paid",
      cases: ["PDL-2026-1022", "PDL-2026-1018"],
      daysAgo: 25,
      paidDaysAgo: 6,
    },
    {
      practice: DENTISTS[2],
      status: "draft",
      cases: ["PDL-2026-1044", "PDL-2026-1045"],
      daysAgo: 0,
    },
    {
      practice: DENTISTS[3],
      status: "paid",
      cases: ["PDL-2026-1024"],
      daysAgo: 18,
      paidDaysAgo: 4,
    },
    {
      practice: DENTISTS[4],
      status: "paid",
      cases: ["PDL-2026-1023"],
      daysAgo: 25,
      paidDaysAgo: 9,
    },
    {
      practice: DENTISTS[4],
      status: "sent",
      cases: ["PDL-2026-1037"],
      daysAgo: 3,
    },
  ];

  let invNum = 5001;
  for (const ir of invoiceRows) {
    const dentist = dentistByKey.get(ir.practice.key)!;
    const lineItems: InvoiceLineItem[] = [];
    let total = 0;
    for (const cn of ir.cases) {
      const caseId = caseByNumber.get(cn);
      if (!caseId) continue;
      // Find product
      const seedCase = seedCases.find((s) => s.caseNumber === cn)!;
      const product = productByKey.get(seedCase.productKey)!;
      const amount = Number(product.basePrice);
      lineItems.push({
        caseId,
        caseNumber: cn,
        description: `${product.name} — Patient ${seedCase.patient}`,
        amount,
      });
      total += amount;
    }
    await db.insert(invoicesTable).values({
      labId: lab.id,
      invoiceNumber: `INV-${invNum++}`,
      dentistClientId: dentist.id,
      lineItems,
      total: total.toFixed(2),
      status: ir.status,
      dueDate: D(-ir.daysAgo + 30),
      sentAt:
        ir.status !== "draft" ? D(-ir.daysAgo) : null,
      paidAt:
        ir.status === "paid" && ir.paidDaysAgo !== undefined
          ? D(-ir.paidDaysAgo)
          : null,
      createdAt: D(-ir.daysAgo - 1),
    });
  }

  // Seed default SLA config
  const existingSla = await db
    .select({ id: labSlaConfigTable.id })
    .from(labSlaConfigTable)
    .where(eq(labSlaConfigTable.labId, lab.id));
  if (existingSla.length === 0) {
    await db.insert(labSlaConfigTable).values({ labId: lab.id, config: DEFAULT_SLA_CONFIG });
  } else {
    await db
      .update(labSlaConfigTable)
      .set({ config: DEFAULT_SLA_CONFIG, updatedAt: new Date() })
      .where(eq(labSlaConfigTable.labId, lab.id));
  }

  return `Seeded lab "${lab.name}" with ${staffRows.length} staff, ${dentistRows.length} dentists, ${productRows.length} products, ${seedCases.length} cases, ${invoiceRows.length} invoices.`;
}

void pool;
