import { Router, type IRouter } from "express";
import { and, desc, eq, gte, inArray, isNull, lt, ne, notInArray } from "drizzle-orm";
import {
  db,
  casesTable,
  caseOutcomesTable,
  caseMessagesTable,
  prescriptionsTable,
  toothRecordsTable,
  caseFilesTable,
  stageEventsTable,
  dentistClientsTable,
  productsTable,
  dentistPreferencesTable,
  type AppliedPreference,
} from "@workspace/db";
import { SubmitPortalCaseBody } from "@workspace/api-zod";
import { requireDentist } from "../lib/auth";
import { buildListItems, nextCaseNumber } from "../lib/case-helpers";

const router: IRouter = Router();

const OPEN_STAGES = [
  "received",
  "awaiting_clarification",
  "in_production",
  "qa",
  "shipped",
];

router.get("/portal/dashboard", requireDentist, async (req, res): Promise<void> => {
  const dentistClientId = req.authedUser!.dentistClientId!;
  const labId = req.authedUser!.labId;

  const [dentist] = await db
    .select()
    .from(dentistClientsTable)
    .where(eq(dentistClientsTable.id, dentistClientId));

  const allCases = await db
    .select()
    .from(casesTable)
    .where(
      and(
        eq(casesTable.labId, labId),
        eq(casesTable.dentistClientId, dentistClientId),
      ),
    )
    .orderBy(desc(casesTable.submittedAt));

  const openCases = allCases.filter((c) => OPEN_STAGES.includes(c.stage));

  // Pending clarifications: cases in awaiting_clarification stage
  const pendingClarifs = allCases.filter(
    (c) => c.stage === "awaiting_clarification",
  );

  // Ready for outcome: shipped without outcome
  const shippedIds = allCases
    .filter((c) => c.stage === "shipped")
    .map((c) => c.id);
  const existingOutcomes = shippedIds.length
    ? await db
        .select({ caseId: caseOutcomesTable.caseId })
        .from(caseOutcomesTable)
        .where(inArray(caseOutcomesTable.caseId, shippedIds))
    : [];
  const outcomeSet = new Set(existingOutcomes.map((o) => o.caseId));
  const readyForOutcome = allCases.filter(
    (c) =>
      c.stage === "shipped" && !outcomeSet.has(c.id),
  );

  // Stats
  const totalCases = allCases.length;
  const outcomes = await db
    .select()
    .from(caseOutcomesTable)
    .where(
      shippedIds.length
        ? inArray(
            caseOutcomesTable.caseId,
            allCases.map((c) => c.id),
          )
        : eq(caseOutcomesTable.caseId, -1),
    );
  const outcomeCount = outcomes.length;
  const firstPassCount = outcomes.filter(
    (o) => o.outcome === "seated_well" || o.outcome === "minor_adjustment",
  ).length;
  const remakeCount = allCases.filter((c) => c.isRemake).length;

  const recent = allCases.slice(0, 8);
  const [fitPromptItemsRaw, recentItemsRaw] = await Promise.all([
    buildListItems(readyForOutcome, labId),
    buildListItems(recent, labId),
  ]);

  // Strip SLA fields — dentist-facing portal does not expose SLA status
  function stripSla<T extends { slaStatus: unknown; slaReason: unknown; slaDueAt: unknown; slaOverdueByDays: unknown; slaCurrentStageDays: unknown; slaStageTargetDays: unknown }>(
    items: T[],
  ) {
    return items.map(({ slaStatus, slaReason, slaDueAt, slaOverdueByDays, slaCurrentStageDays, slaStageTargetDays, ...rest }) => rest);
  }

  const fitPromptItems = stripSla(fitPromptItemsRaw);
  const recentItems = stripSla(recentItemsRaw);

  // Monthly volume — case count + estimated billed amount (product basePrice)
  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const productIds = [...new Set(allCases.map((c) => c.productId))];
  const products = productIds.length
    ? await db
        .select()
        .from(productsTable)
        .where(inArray(productsTable.id, productIds))
    : [];
  const priceById = new Map(
    products.map((p) => [p.id, Number(p.basePrice) || 0]),
  );
  const thisMonthCases = allCases.filter(
    (c) => c.submittedAt >= startOfThisMonth,
  );
  const lastMonthCases = allCases.filter(
    (c) => c.submittedAt >= startOfLastMonth && c.submittedAt < startOfThisMonth,
  );
  const sumPrice = (cs: typeof allCases) =>
    cs.reduce((sum, c) => sum + (priceById.get(c.productId) ?? 0), 0);

  res.json({
    dentistName: dentist?.dentistName ?? "Doctor",
    practiceName: dentist?.practiceName ?? "Practice",
    openCases: openCases.length,
    clarificationsPending: pendingClarifs.length,
    readyToReview: readyForOutcome.length,
    fitPromptCases: fitPromptItems,
    recentCases: recentItems,
    lifetimeStats: {
      totalCases,
      firstPassFitRate: outcomeCount
        ? Number((firstPassCount / outcomeCount).toFixed(3))
        : 0,
      remakeRate: totalCases
        ? Number((remakeCount / totalCases).toFixed(3))
        : 0,
    },
    monthlyVolume: {
      casesThisMonth: thisMonthCases.length,
      casesLastMonth: lastMonthCases.length,
      amountThisMonth: Math.round(sumPrice(thisMonthCases) * 100) / 100,
      amountLastMonth: Math.round(sumPrice(lastMonthCases) * 100) / 100,
    },
  });
});

router.get(
  "/portal/preferences",
  requireDentist,
  async (req, res): Promise<void> => {
    const dentistClientId = req.authedUser!.dentistClientId!;
    const labId = req.authedUser!.labId;
    const [d] = await db
      .select({
        id: dentistClientsTable.id,
        preferences: dentistClientsTable.preferences,
      })
      .from(dentistClientsTable)
      .where(
        and(
          eq(dentistClientsTable.id, dentistClientId),
          eq(dentistClientsTable.labId, labId),
        ),
      );
    if (!d) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const prefs = await db
      .select()
      .from(dentistPreferencesTable)
      .where(
        and(
          eq(dentistPreferencesTable.dentistClientId, dentistClientId),
          eq(dentistPreferencesTable.labId, labId),
        ),
      );
    const out = prefs.map((p) => ({
      id: p.id,
      dentistClientId: p.dentistClientId,
      category: p.category,
      rule: p.rule,
      appliesTo: p.appliesTo ?? null,
      createdAt: p.createdAt.toISOString(),
    }));
    // Surface legacy free-text preferences as a synthetic, non-persisted row
    // so the dentist sees what the lab has on file. Migration to a structured
    // row is left to the lab-staff endpoint to keep this handler read-only.
    if (out.length === 0 && d.preferences) {
      out.push({
        id: 0,
        dentistClientId,
        category: "general note",
        rule: d.preferences,
        appliesTo: null,
        createdAt: new Date(0).toISOString(),
      });
    }
    res.json(out);
  },
);

router.get("/portal/cases", requireDentist, async (req, res): Promise<void> => {
  const dentistClientId = req.authedUser!.dentistClientId!;
  const labId = req.authedUser!.labId;
  const rows = await db
    .select()
    .from(casesTable)
    .where(
      and(
        eq(casesTable.labId, labId),
        eq(casesTable.dentistClientId, dentistClientId),
      ),
    )
    .orderBy(desc(casesTable.submittedAt));
  const items = await buildListItems(rows, labId);
  res.json(
    items.map(({ slaStatus, slaReason, slaDueAt, slaOverdueByDays, slaCurrentStageDays, slaStageTargetDays, ...rest }) => rest),
  );
});

router.post(
  "/portal/cases",
  requireDentist,
  async (req, res): Promise<void> => {
    const parsed = SubmitPortalCaseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const dentistClientId = req.authedUser!.dentistClientId!;
    const labId = req.authedUser!.labId;
    const userId = req.authedUser!.id;

    const [productCheck] = await db
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(and(eq(productsTable.id, parsed.data.productId), eq(productsTable.labId, labId)));
    if (!productCheck) {
      res.status(400).json({ error: "Invalid productId" });
      return;
    }

    const caseNumber = await nextCaseNumber(labId);
    const stage =
      parsed.data.prescription &&
      parsed.data.prescription.confidence < 0.7
        ? "awaiting_clarification"
        : "received";
    const intakeMethod =
      (parsed.data.intakeMethod as
        | "digital_scan"
        | "physical_pickup"
        | "physical_ship"
        | null
        | undefined) ?? "digital_scan";
    const [created] = await db
      .insert(casesTable)
      .values({
        labId,
        caseNumber,
        dentistClientId,
        productId: parsed.data.productId,
        patientInitials: parsed.data.patientInitials,
        dueDate: new Date(parsed.data.dueDate),
        stage,
        priority: "standard",
        notes: parsed.data.specialInstructions ?? parsed.data.notes ?? null,
        intakeMethod,
        pickupWindow: parsed.data.pickupWindow ?? null,
        shippingNote: parsed.data.shippingNote ?? null,
      })
      .returning();
    if (parsed.data.teeth?.length) {
      await db.insert(toothRecordsTable).values(
        parsed.data.teeth.map((t) => ({
          caseId: created.id,
          toothNumberFdi: t.toothNumberFdi,
          restorationType: t.restorationType,
          shadeSystem: parsed.data.shadeSystem ?? "Vita Classical",
          shadeCode: parsed.data.shadeCode ?? "A2",
          marginDesign: t.marginDesign ?? null,
        })),
      );
    }
    if (parsed.data.rxImageDataUrl || parsed.data.rxRawText) {
      await db.insert(caseFilesTable).values({
        caseId: created.id,
        fileType: "rx_photo",
        filename: "rx-upload.jpg",
        url: parsed.data.rxImageDataUrl ?? "",
        source: "portal",
        uploadedByUserId: userId,
      });
    }
    if (parsed.data.dentistCadUrl) {
      await db.insert(caseFilesTable).values({
        caseId: created.id,
        fileType: "dentist_cad",
        filename: "dentist-cad.stl",
        url: parsed.data.dentistCadUrl,
        source: "portal",
        uploadedByUserId: userId,
      });
    }
    if (parsed.data.prescription) {
      const presc = parsed.data.prescription;
      // Trust appliedPreferences from the client — they come directly from the
      // AI extraction result which runs against the same preference rules.
      const appliedPrefs: AppliedPreference[] =
        (presc.appliedPreferences as AppliedPreference[] | undefined) ?? [];
      await db.insert(prescriptionsTable).values({
        caseId: created.id,
        rawText: parsed.data.rxRawText ?? null,
        rawImageUrl: parsed.data.rxImageDataUrl ?? null,
        aiStatus:
          presc.confidence < 0.7 ? "needs_clarification" : "extracted",
        aiConfidence: String(presc.confidence),
        missingFields: presc.missingFields ?? [],
        ambiguities: presc.ambiguities ?? [],
        appliedPreferences: appliedPrefs,
        clarificationDraft: presc.clarificationDraft ?? null,
      });
    }
    await db.insert(stageEventsTable).values({
      caseId: created.id,
      fromStage: null,
      toStage: stage,
      byUserId: userId,
      notes: "Submitted via dentist portal",
    });
    res.status(201).json({
      id: created.id,
      caseNumber: created.caseNumber,
      dentistClientId: created.dentistClientId,
      productId: created.productId,
      patientInitials: created.patientInitials,
      stage: created.stage,
      assignedTechnicianId: created.assignedTechnicianId,
      dueDate: created.dueDate.toISOString(),
      submittedAt: created.submittedAt.toISOString(),
      isRemake: created.isRemake,
      parentCaseId: created.parentCaseId,
      priority: created.priority,
      notes: created.notes,
    });
  },
);

export default router;
