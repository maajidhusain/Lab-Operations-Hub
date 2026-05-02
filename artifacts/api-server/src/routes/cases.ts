import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import {
  db,
  casesTable,
  toothRecordsTable,
  prescriptionsTable,
  stageEventsTable,
  caseMessagesTable,
  caseOutcomesTable,
  dentistClientsTable,
  productsTable,
  usersTable,
} from "@workspace/db";
import {
  CreateCaseBody,
  UpdateCaseBody,
  AdvanceCaseBody,
  AssignCaseBody,
  SendCaseMessageBody,
  SendClarificationBody,
  RecordCaseOutcomeBody,
  CreateRemakeBody,
} from "@workspace/api-zod";
import { requireAuth, requireLabStaff } from "../lib/auth";
import {
  buildListItems,
  getCaseDetail,
  nextCaseNumber,
} from "../lib/case-helpers";
import {
  caseMessageOut,
  caseOut,
  dentistOut,
  fileOut,
  outcomeOut,
  productOut,
  rxOut,
  stageEventOut,
  toothOut,
  userOut,
} from "../lib/serializers";

const router: IRouter = Router();

function parseId(raw: unknown): number | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

router.get("/cases", requireLabStaff, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const stage = typeof req.query.stage === "string" ? req.query.stage : null;
  const dentistClientId = req.query.dentistClientId
    ? Number(req.query.dentistClientId)
    : null;
  const tech = req.query.assignedTechnicianId
    ? Number(req.query.assignedTechnicianId)
    : null;

  const conds = [eq(casesTable.labId, labId)];
  if (stage) conds.push(eq(casesTable.stage, stage));
  if (dentistClientId) conds.push(eq(casesTable.dentistClientId, dentistClientId));
  if (tech) conds.push(eq(casesTable.assignedTechnicianId, tech));

  const rows = await db
    .select()
    .from(casesTable)
    .where(and(...conds))
    .orderBy(desc(casesTable.submittedAt));
  res.json(await buildListItems(rows, labId));
});

router.post("/cases", requireLabStaff, async (req, res): Promise<void> => {
  const parsed = CreateCaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const caseNumber = await nextCaseNumber(labId);
  const dueDate = new Date(parsed.data.dueDate);
  const [c] = await db
    .insert(casesTable)
    .values({
      labId,
      caseNumber,
      dentistClientId: parsed.data.dentistClientId,
      productId: parsed.data.productId,
      patientInitials: parsed.data.patientInitials,
      stage: "new",
      dueDate,
      notes: parsed.data.notes ?? null,
      priority: parsed.data.priority ?? "standard",
    })
    .returning();
  if (Array.isArray(parsed.data.teeth)) {
    for (const t of parsed.data.teeth) {
      await db.insert(toothRecordsTable).values({
        caseId: c.id,
        toothNumberFdi: t.toothNumberFdi,
        restorationType: t.restorationType,
        shadeSystem: t.shadeSystem ?? "Vita Classical",
        shadeCode: t.shadeCode ?? "A2",
        marginDesign: t.marginDesign ?? null,
      });
    }
  }
  await db.insert(stageEventsTable).values({
    caseId: c.id,
    fromStage: null,
    toStage: "new",
    byUserId: req.authedUser!.id,
    notes: "Case created",
  });
  res.status(201).json(caseOut(c));
});

router.get("/cases/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (id == null) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const labId = req.authedUser!.labId;
  const detail = await getCaseDetail(id, labId);
  if (!detail) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  // Dentist can only see own cases
  if (
    req.authedUser!.role === "dentist" &&
    detail.case.dentistClientId !== req.authedUser!.dentistClientId
  ) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({
    case: caseOut(detail.case),
    dentist: dentistOut(detail.dentist),
    product: productOut(detail.product),
    technician: detail.technician ? userOut(detail.technician) : null,
    toothRecords: detail.teeth.map(toothOut),
    files: detail.files.map(fileOut),
    prescription: detail.prescription ? rxOut(detail.prescription) : null,
    stageHistory: detail.stageEvents.map((s) =>
      stageEventOut(s, detail.stageActorMap.get(s.byUserId) ?? "—"),
    ),
    outcome: detail.outcome
      ? outcomeOut(detail.outcome, detail.outcomeActorName ?? "—")
      : null,
    parentCaseId: detail.case.parentCaseId,
  });
});

router.patch("/cases/:id", requireLabStaff, async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (id == null) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateCaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const update: Record<string, unknown> = {};
  if (parsed.data.notes !== undefined) update.notes = parsed.data.notes;
  if (parsed.data.priority !== undefined) update.priority = parsed.data.priority;
  if (parsed.data.dueDate !== undefined && parsed.data.dueDate !== null)
    update.dueDate = new Date(parsed.data.dueDate);
  const [c] = await db
    .update(casesTable)
    .set(update)
    .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)))
    .returning();
  if (!c) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(caseOut(c));
});

router.post(
  "/cases/:id/advance",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = AdvanceCaseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const [existing] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!existing) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const updates: Record<string, unknown> = { stage: parsed.data.toStage };
    if (parsed.data.toStage === "shipped") updates.shippedAt = new Date();
    const [c] = await db
      .update(casesTable)
      .set(updates)
      .where(eq(casesTable.id, id))
      .returning();
    await db.insert(stageEventsTable).values({
      caseId: id,
      fromStage: existing.stage,
      toStage: parsed.data.toStage,
      byUserId: req.authedUser!.id,
      notes: parsed.data.notes ?? null,
    });
    res.json(caseOut(c));
  },
);

router.post(
  "/cases/:id/assign",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = AssignCaseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const [c] = await db
      .update(casesTable)
      .set({ assignedTechnicianId: parsed.data.technicianId })
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)))
      .returning();
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(caseOut(c));
  },
);

router.get(
  "/cases/:id/messages",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const labId = req.authedUser!.labId;
    const [c] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (
      req.authedUser!.role === "dentist" &&
      c.dentistClientId !== req.authedUser!.dentistClientId
    ) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const msgs = await db
      .select()
      .from(caseMessagesTable)
      .where(eq(caseMessagesTable.caseId, id))
      .orderBy(caseMessagesTable.at);
    const senderIds = [...new Set(msgs.map((m) => m.senderUserId))];
    const senders = senderIds.length
      ? await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.id, senderIds[0]))
      : [];
    // simpler: fetch each
    const senderMap = new Map<number, string>();
    for (const sid of senderIds) {
      if (!senderMap.has(sid)) {
        const [u] = await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.id, sid));
        senderMap.set(sid, u?.name ?? "—");
      }
    }
    void senders;
    res.json(
      msgs.map((m) => caseMessageOut(m, senderMap.get(m.senderUserId) ?? "—")),
    );
  },
);

router.post(
  "/cases/:id/messages",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = SendCaseMessageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const [c] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const [m] = await db
      .insert(caseMessagesTable)
      .values({
        caseId: id,
        senderUserId: req.authedUser!.id,
        senderRole: req.authedUser!.role,
        body: parsed.data.body,
        isClarificationRequest: parsed.data.isClarificationRequest ?? false,
      })
      .returning();
    res
      .status(201)
      .json(caseMessageOut(m, req.authedUser!.name));
  },
);

router.post(
  "/cases/:id/clarification/send",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = SendClarificationBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const [c] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    await db.insert(caseMessagesTable).values({
      caseId: id,
      senderUserId: req.authedUser!.id,
      senderRole: req.authedUser!.role,
      body: parsed.data.body,
      isClarificationRequest: true,
    });
    await db
      .update(prescriptionsTable)
      .set({
        clarificationDraft: parsed.data.body,
        clarificationSentAt: new Date(),
        aiStatus: "needs_clarification",
      })
      .where(eq(prescriptionsTable.caseId, id));
    const [updated] = await db
      .update(casesTable)
      .set({ stage: "awaiting_clarification" })
      .where(eq(casesTable.id, id))
      .returning();
    await db.insert(stageEventsTable).values({
      caseId: id,
      fromStage: c.stage,
      toStage: "awaiting_clarification",
      byUserId: req.authedUser!.id,
      notes: "Clarification sent to dentist",
    });
    res.json(caseOut(updated));
  },
);

router.post(
  "/cases/:id/outcome",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = RecordCaseOutcomeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const [c] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (
      req.authedUser!.role === "dentist" &&
      c.dentistClientId !== req.authedUser!.dentistClientId
    ) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const [o] = await db
      .insert(caseOutcomesTable)
      .values({
        caseId: id,
        outcome: parsed.data.outcome,
        photoUrl: parsed.data.photoUrl ?? null,
        notes: parsed.data.notes ?? null,
        reportedByUserId: req.authedUser!.id,
      })
      .returning();
    await db
      .update(casesTable)
      .set({ stage: "outcome_recorded" })
      .where(eq(casesTable.id, id));
    await db.insert(stageEventsTable).values({
      caseId: id,
      fromStage: c.stage,
      toStage: "outcome_recorded",
      byUserId: req.authedUser!.id,
      notes: `Outcome: ${parsed.data.outcome}`,
    });
    res.status(201).json(outcomeOut(o, req.authedUser!.name));
  },
);

router.post(
  "/cases/:id/remake",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = parseId(req.params.id);
    if (id == null) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = CreateRemakeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const [parent] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!parent) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const newNum = await nextCaseNumber(labId);
    const due = new Date();
    due.setDate(due.getDate() + 5);
    const [remake] = await db
      .insert(casesTable)
      .values({
        labId,
        caseNumber: newNum,
        dentistClientId: parent.dentistClientId,
        productId: parent.productId,
        patientInitials: parent.patientInitials,
        stage: "new",
        dueDate: due,
        isRemake: true,
        parentCaseId: parent.id,
        remakeReasonCode: parsed.data.reasonCode,
        priority: "rush",
        notes: parsed.data.notes ?? `Remake of ${parent.caseNumber}`,
      })
      .returning();
    // Copy tooth records
    const teeth = await db
      .select()
      .from(toothRecordsTable)
      .where(eq(toothRecordsTable.caseId, parent.id));
    for (const t of teeth) {
      await db.insert(toothRecordsTable).values({
        caseId: remake.id,
        toothNumberFdi: t.toothNumberFdi,
        restorationType: t.restorationType,
        shadeSystem: t.shadeSystem,
        shadeCode: t.shadeCode,
        marginDesign: t.marginDesign,
      });
    }
    await db.insert(stageEventsTable).values({
      caseId: remake.id,
      fromStage: null,
      toStage: "new",
      byUserId: req.authedUser!.id,
      notes: `Remake created from ${parent.caseNumber} (${parsed.data.reasonCode})`,
    });
    res.status(201).json(caseOut(remake));
  },
);

export default router;
