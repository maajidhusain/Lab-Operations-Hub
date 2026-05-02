import {
  db,
  dentistClientsTable,
  productsTable,
  casesTable,
  toothRecordsTable,
  prescriptionsTable,
  stageEventsTable,
} from "@workspace/db";

type DbOrTx = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

const D = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);

const STARTER_PRODUCTS = [
  {
    name: "Zirconia Crown",
    category: "Crown",
    material: "Zirconia (BruxZir)",
    defaultTurnaroundDays: 7,
    basePrice: 189,
  },
  {
    name: "e.max Crown",
    category: "Crown",
    material: "Lithium Disilicate",
    defaultTurnaroundDays: 7,
    basePrice: 215,
  },
  {
    name: "PFM Crown",
    category: "Crown",
    material: "Porcelain-Fused-to-Metal",
    defaultTurnaroundDays: 8,
    basePrice: 175,
  },
  {
    name: "Porcelain Veneer",
    category: "Veneer",
    material: "Pressed Lithium Disilicate",
    defaultTurnaroundDays: 9,
    basePrice: 245,
  },
  {
    name: "Night Guard",
    category: "Appliance",
    material: "Hard Acrylic",
    defaultTurnaroundDays: 5,
    basePrice: 95,
  },
];

const STARTER_DENTISTS = [
  {
    practice: "Sample Family Dentistry",
    dentist: "Dr. Sample One",
    email: "drone@sample-dentistry.example",
    phone: "(555) 010-0101",
    preferences:
      "Sample preferences — replace with each practice's actual notes (margin design, shade tendencies, etc.)",
    paymentTerms: "net30",
  },
  {
    practice: "Example Smiles Group",
    dentist: "Dr. Sample Two",
    email: "drtwo@example-smiles.example",
    phone: "(555) 010-0202",
    preferences: null,
    paymentTerms: "net15",
  },
  {
    practice: "Demo Dental Studio",
    dentist: "Dr. Sample Three",
    email: "drthree@demo-dental.example",
    phone: "(555) 010-0303",
    preferences: "Prefers all-zirconia for posterior crowns.",
    paymentTerms: "net30",
  },
];

/**
 * Seed a small starter set of demo data for a brand-new lab so the dashboard
 * isn't empty on first login. Inserts only into the given lab — does not
 * touch any other lab's data.
 */
export async function seedStarterDataForLab(
  labId: number,
  ownerUserId: number,
  labNamePrefix: string,
  client: DbOrTx = db,
): Promise<void> {
  // Products
  const productRows = await client
    .insert(productsTable)
    .values(
      STARTER_PRODUCTS.map((p) => ({
        labId,
        name: p.name,
        category: p.category,
        material: p.material,
        defaultTurnaroundDays: p.defaultTurnaroundDays,
        basePrice: String(p.basePrice),
      })),
    )
    .returning();
  const productByName = new Map(productRows.map((p) => [p.name, p]));

  // Dentists
  const dentistRows = await client
    .insert(dentistClientsTable)
    .values(
      STARTER_DENTISTS.map((d) => ({
        labId,
        practiceName: d.practice,
        dentistName: d.dentist,
        email: d.email,
        phone: d.phone,
        paymentTerms: d.paymentTerms,
        preferences: d.preferences,
        acceptsDentistCad: false,
      })),
    )
    .returning();

  // A short prefix derived from the lab name + lab id makes the demo case
  // numbers globally unique across labs (cases.case_number has a global
  // unique constraint).
  const slug =
    labNamePrefix
      .replace(/[^a-zA-Z0-9]+/g, "")
      .slice(0, 4)
      .toUpperCase() || "LAB";
  const casePrefix = `${slug}${labId}`;

  type DemoCase = {
    n: number;
    dentistIdx: number;
    productName: string;
    patient: string;
    stage: string;
    due: number;
    submittedDaysAgo: number;
    shippedDaysAgo?: number;
    teeth: { fdi: number; type: string; shade: string; margin?: string }[];
    rx?: {
      confidence: number;
      aiStatus: string;
      missing?: string[];
      ambiguities?: string[];
      clarificationDraft?: string;
    };
  };

  const demoCases: DemoCase[] = [
    {
      n: 1001,
      dentistIdx: 0,
      productName: "Zirconia Crown",
      patient: "A.B.",
      stage: "in_production",
      due: 4,
      submittedDaysAgo: 2,
      teeth: [{ fdi: 36, type: "Zirconia Crown", shade: "A2" }],
      rx: { confidence: 0.94, aiStatus: "extracted" },
    },
    {
      n: 1002,
      dentistIdx: 1,
      productName: "e.max Crown",
      patient: "C.D.",
      stage: "qa",
      due: 1,
      submittedDaysAgo: 5,
      teeth: [
        { fdi: 11, type: "e.max Crown", shade: "B1", margin: "Chamfer" },
      ],
      rx: { confidence: 0.91, aiStatus: "extracted" },
    },
    {
      n: 1003,
      dentistIdx: 2,
      productName: "Zirconia Crown",
      patient: "E.F.",
      stage: "received",
      due: 7,
      submittedDaysAgo: 0,
      teeth: [{ fdi: 14, type: "Zirconia Crown", shade: "A2" }],
      rx: { confidence: 0.93, aiStatus: "extracted" },
    },
    {
      n: 1004,
      dentistIdx: 0,
      productName: "Porcelain Veneer",
      patient: "G.H.",
      stage: "awaiting_clarification",
      due: 8,
      submittedDaysAgo: 1,
      teeth: [
        { fdi: 11, type: "Veneer", shade: "BL2", margin: "Feather" },
        { fdi: 21, type: "Veneer", shade: "BL2", margin: "Feather" },
      ],
      rx: {
        confidence: 0.61,
        aiStatus: "needs_clarification",
        missing: ["margin design"],
        ambiguities: [
          "Shade noted as 'BL2/BL3' on the Rx — please pick one for the veneers",
        ],
        clarificationDraft:
          "Hi Dr. Sample One — quick clarification on the veneer case for patient G.H. (teeth 11, 21). The shade is written as BL2/BL3 — could you confirm which one before we start CAD? Thanks!",
      },
    },
    {
      n: 1005,
      dentistIdx: 1,
      productName: "Zirconia Crown",
      patient: "I.J.",
      stage: "shipped",
      due: -1,
      submittedDaysAgo: 8,
      shippedDaysAgo: 1,
      teeth: [{ fdi: 46, type: "Zirconia Crown", shade: "A3" }],
    },
  ];

  const stageOrder = ["received", "in_production", "qa", "shipped", "invoiced"];

  for (const dc of demoCases) {
    const dentist = dentistRows[dc.dentistIdx];
    const product = productByName.get(dc.productName);
    if (!dentist || !product) continue;
    const submittedAt = D(-dc.submittedDaysAgo);
    const [created] = await client
      .insert(casesTable)
      .values({
        labId,
        caseNumber: `${casePrefix}-${dc.n}`,
        dentistClientId: dentist.id,
        productId: product.id,
        patientInitials: dc.patient,
        stage: dc.stage,
        assignedTechnicianId: null,
        dueDate: D(dc.due),
        submittedAt,
        shippedAt:
          dc.shippedDaysAgo !== undefined ? D(-dc.shippedDaysAgo) : null,
        isRemake: false,
        priority: "standard",
      })
      .returning();

    if (dc.teeth.length) {
      await client.insert(toothRecordsTable).values(
        dc.teeth.map((t) => ({
          caseId: created.id,
          toothNumberFdi: t.fdi,
          restorationType: t.type,
          shadeSystem: "Vita Classical",
          shadeCode: t.shade,
          marginDesign: t.margin ?? null,
        })),
      );
    }

    if (dc.rx) {
      await client.insert(prescriptionsTable).values({
        caseId: created.id,
        rawText: null,
        rawImageUrl: null,
        aiStatus: dc.rx.aiStatus,
        aiConfidence: String(dc.rx.confidence),
        missingFields: dc.rx.missing ?? [],
        ambiguities: dc.rx.ambiguities ?? [],
        clarificationDraft: dc.rx.clarificationDraft ?? null,
        clarificationSentAt: null,
      });
    }

    // Stage history: always start with "received"
    await client.insert(stageEventsTable).values({
      caseId: created.id,
      fromStage: null,
      toStage: "received",
      byUserId: ownerUserId,
      at: submittedAt,
      notes: "Case received",
    });
    if (dc.stage === "awaiting_clarification") {
      await client.insert(stageEventsTable).values({
        caseId: created.id,
        fromStage: "received",
        toStage: "awaiting_clarification",
        byUserId: ownerUserId,
        at: new Date(submittedAt.getTime() + 60 * 60 * 1000),
        notes: "AI flagged low confidence — clarification drafted",
      });
    } else {
      const idx = stageOrder.indexOf(dc.stage);
      for (let i = 1; i <= idx; i++) {
        const at = new Date(
          submittedAt.getTime() + i * 24 * 60 * 60 * 1000,
        );
        await client.insert(stageEventsTable).values({
          caseId: created.id,
          fromStage: stageOrder[i - 1],
          toStage: stageOrder[i],
          byUserId: ownerUserId,
          at,
          notes: null,
        });
      }
    }
  }
}
