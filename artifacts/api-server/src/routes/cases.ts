import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import {
  db,
  casesTable,
  toothRecordsTable,
  caseMessagesTable,
  stageEventsTable,
  caseOutcomesTable,
  prescriptionsTable,
  caseFilesTable,
  usersTable,
  dentistClientsTable,
  invoicesTable,
  productsTable,
  type InvoiceLineItem,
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
  ListCasesQueryParams,
} from "@workspace/api-zod";
import { requireLabStaff, requireAuth } from "../lib/auth";
import {
  buildListItems,
  getCaseDetail,
  getLabSlaConfig,
  nextCaseNumber,
} from "../lib/case-helpers";
import {
  caseOut,
  toothOut,
  fileOut,
  rxOut,
  stageEventOut,
  outcomeOut,
  caseMessageOut,
  dentistOut,
  productOut,
  userOut,
} from "../lib/serializers";
import { draftClarification } from "../lib/rx-extract";
import { fireAndForgetEvaluate } from "../lib/notifications";

const router: IRouter = Router();

router.get("/cases", requireLabStaff, async (req, res): Promise<void> => {
  const parsed = ListCasesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const slaStatusFilter = typeof req.query.slaStatus === "string" ? req.query.slaStatus : null;
  const conditions = [eq(casesTable.labId, labId)];
  if (parsed.data.stage)
    conditions.push(eq(casesTable.stage, parsed.data.stage));
  if (parsed.data.dentistClientId)
    conditions.push(
      eq(casesTable.dentistClientId, parsed.data.dentistClientId),
    );
  if (parsed.data.assignedTechnicianId)
    conditions.push(
      eq(casesTable.assignedTechnicianId, parsed.data.assignedTechnicianId),
    );
  const rows = await db
    .select()
    .from(casesTable)
    .where(and(...conditions))
    .orderBy(desc(casesTable.submittedAt));

  const slaConfig = await getLabSlaConfig(labId);
  let items = await buildListItems(rows, labId, slaConfig);

  if (slaStatusFilter === "at_risk" || slaStatusFilter === "overdue" || slaStatusFilter === "on_track") {
    items = items.filter((c) => c.slaStatus === slaStatusFilter);
  }

  res.json(items);
});

router.post("/cases", requireLabStaff, async (req, res): Promise<void> => {
  const parsed = CreateCaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const userId = req.authedUser!.id;

  const [dentistCheck] = await db
    .select({ id: dentistClientsTable.id })
    .from(dentistClientsTable)
    .where(and(eq(dentistClientsTable.id, parsed.data.dentistClientId), eq(dentistClientsTable.labId, labId)));
  if (!dentistCheck) {
    res.status(400).json({ error: "Invalid dentistClientId" });
    return;
  }
  const [productCheck] = await db
    .select({ id: productsTable.id })
    .from(productsTable)
    .where(and(eq(productsTable.id, parsed.data.productId), eq(productsTable.labId, labId)));
  if (!productCheck) {
    res.status(400).json({ error: "Invalid productId" });
    return;
  }

  const caseNumber = await nextCaseNumber(labId);
  const [created] = await db
    .insert(casesTable)
    .values({
      labId,
      caseNumber,
      dentistClientId: parsed.data.dentistClientId,
      productId: parsed.data.productId,
      patientInitials: parsed.data.patientInitials,
      dueDate: new Date(parsed.data.dueDate),
      priority: parsed.data.priority ?? "standard",
      notes: parsed.data.notes ?? null,
      stage: "received",
    })
    .returning();
  await db.insert(stageEventsTable).values({
    caseId: created.id,
    fromStage: null,
    toStage: "received",
    byUserId: userId,
    notes: "Case created",
  });
  res.status(201).json(caseOut(created));
});

function assembleCaseDetail(detail: NonNullable<Awaited<ReturnType<typeof getCaseDetail>>>) {
  return {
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
    sla: detail.sla ?? null,
  };
}

router.get("/cases/:id", requireAuth, async (req, res): Promise<void> => {
  const id = Number(
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
  );
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const labId = req.authedUser!.labId;
  const detail = await getCaseDetail(id, labId);
  if (!detail) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  // Dentist scope check
  if (
    req.authedUser!.role === "dentist" &&
    detail.case.dentistClientId !== req.authedUser!.dentistClientId
  ) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const payload = assembleCaseDetail(detail);
  if (req.authedUser!.role === "dentist") {
    const { sla: _sla, ...rest } = payload;
    res.json(rest);
    return;
  }
  res.json(payload);
});

router.patch("/cases/:id", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
  );
  if (!Number.isFinite(id)) {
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
  if (parsed.data.priority) update.priority = parsed.data.priority;
  if (parsed.data.notes !== undefined) update.notes = parsed.data.notes;
  if (parsed.data.dueDate) update.dueDate = new Date(parsed.data.dueDate);
  const [updated] = await db
    .update(casesTable)
    .set(update)
    .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(caseOut(updated));
});

router.post(
  "/cases/:id/advance",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = AdvanceCaseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const userId = req.authedUser!.id;
    const [current] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!current) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (parsed.data.toStage === "remake") {
      res.status(400).json({
        error:
          "Cannot advance directly to remake stage. Use POST /cases/:id/remake with a reason code.",
      });
      return;
    }
    const update: Record<string, unknown> = { stage: parsed.data.toStage };
    if (parsed.data.toStage === "shipped") update.shippedAt = new Date();
    const [updated] = await db
      .update(casesTable)
      .set(update)
      .where(eq(casesTable.id, id))
      .returning();
    await db.insert(stageEventsTable).values({
      caseId: id,
      fromStage: current.stage,
      toStage: parsed.data.toStage,
      byUserId: userId,
      notes: parsed.data.notes ?? null,
    });
    if (
      parsed.data.toStage === "shipped" &&
      current.stage !== "shipped"
    ) {
      const existingInvoices = await db
        .select({ lineItems: invoicesTable.lineItems })
        .from(invoicesTable)
        .where(eq(invoicesTable.labId, labId));
      const alreadyInvoiced = existingInvoices.some((row) =>
        (row.lineItems as InvoiceLineItem[]).some((li) => li.caseId === id),
      );
      if (!alreadyInvoiced) {
        const [product] = await db
          .select()
          .from(productsTable)
          .where(eq(productsTable.id, current.productId));
        const amount = product ? Number(product.basePrice) : 0;
        const description = product
          ? `${product.name} — Patient ${current.patientInitials}`
          : `Case ${current.caseNumber}`;
        const lineItems: InvoiceLineItem[] = [
          {
            caseId: id,
            caseNumber: current.caseNumber,
            description,
            amount,
          },
        ];
        const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${id}`;
        const dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const dueDateStr = dueDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        const totalStr = amount.toFixed(2);
        await db.transaction(async (tx) => {
          await tx.insert(invoicesTable).values({
            labId,
            invoiceNumber,
            dentistClientId: current.dentistClientId,
            lineItems,
            total: totalStr,
            status: "sent",
            dueDate,
            sentAt: new Date(),
          });
          await tx.insert(caseMessagesTable).values({
            caseId: id,
            senderUserId: userId,
            senderRole: req.authedUser!.role,
            body:
              `📄 Invoice ${invoiceNumber} has been issued for this case.\n\n` +
              `Total: $${totalStr}\n` +
              `Due: ${dueDateStr}\n\n` +
              `Please reply to this case with any billing questions. Thank you!`,
            isClarificationRequest: false,
          });
          await tx.insert(stageEventsTable).values({
            caseId: id,
            fromStage: "shipped",
            toStage: "shipped",
            byUserId: userId,
            notes: `Invoice ${invoiceNumber} sent to dentist via portal — $${totalStr}, due ${dueDateStr}`,
          });
        });
      }
    }
    fireAndForgetEvaluate(labId);
    res.json(caseOut(updated));
  },
);

router.post(
  "/cases/:id/assign",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = AssignCaseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    if (parsed.data.assignedTechnicianId != null) {
      const [techCheck] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(and(eq(usersTable.id, parsed.data.assignedTechnicianId), eq(usersTable.labId, labId)));
      if (!techCheck) {
        res.status(400).json({ error: "Invalid assignedTechnicianId" });
        return;
      }
    }
    const [updated] = await db
      .update(casesTable)
      .set({ assignedTechnicianId: parsed.data.assignedTechnicianId })
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(caseOut(updated));
  },
);

router.get(
  "/cases/:id/messages",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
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
    const messages = await db
      .select()
      .from(caseMessagesTable)
      .where(eq(caseMessagesTable.caseId, id))
      .orderBy(caseMessagesTable.at);
    const senderIds = [...new Set(messages.map((m) => m.senderUserId))];
    const senders = senderIds.length
      ? await db.select().from(usersTable)
      : [];
    const senderMap = new Map(senders.map((u) => [u.id, u.name]));
    res.json(
      messages.map((m) =>
        caseMessageOut(m, senderMap.get(m.senderUserId) ?? "—"),
      ),
    );
  },
);

router.post(
  "/cases/:id/messages",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = SendCaseMessageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const userId = req.authedUser!.id;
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
    const [msg] = await db
      .insert(caseMessagesTable)
      .values({
        caseId: id,
        senderUserId: userId,
        senderRole: req.authedUser!.role,
        body: parsed.data.body,
        isClarificationRequest: parsed.data.isClarificationRequest ?? false,
      })
      .returning();
    if (
      req.authedUser!.role === "dentist" &&
      c.stage === "awaiting_clarification"
    ) {
      await db
        .update(casesTable)
        .set({ stage: "received" })
        .where(eq(casesTable.id, id));
      await db.insert(stageEventsTable).values({
        caseId: id,
        fromStage: "awaiting_clarification",
        toStage: "received",
        byUserId: userId,
        notes: "Dentist replied — back in queue",
      });
      await db
        .update(prescriptionsTable)
        .set({ aiStatus: "clarified" })
        .where(eq(prescriptionsTable.caseId, id));
    }
    res
      .status(201)
      .json(caseMessageOut(msg, req.authedUser!.name));
  },
);

router.post(
  "/cases/:id/clarification/send",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = SendClarificationBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const userId = req.authedUser!.id;
    const [c] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!c) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    let body = parsed.data.body;
    if (!body || body.trim() === "") {
      const [rx] = await db
        .select()
        .from(prescriptionsTable)
        .where(eq(prescriptionsTable.caseId, id));
      const [d] = await db
        .select()
        .from(dentistClientsTable)
        .where(eq(dentistClientsTable.id, c.dentistClientId));
      body =
        rx?.clarificationDraft ??
        (await draftClarification({
          dentistName: d?.dentistName ?? "Doctor",
          patientInitials: c.patientInitials,
          missingFields: rx?.missingFields ?? [],
          ambiguities: rx?.ambiguities ?? [],
        }));
    }
    await db.insert(caseMessagesTable).values({
      caseId: id,
      senderUserId: userId,
      senderRole: req.authedUser!.role,
      body,
      isClarificationRequest: true,
    });
    await db
      .update(prescriptionsTable)
      .set({ clarificationSentAt: new Date(), aiStatus: "needs_clarification" })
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
      byUserId: userId,
      notes: "Clarification sent to dentist",
    });
    res.json(caseOut(updated));
  },
);

router.post(
  "/cases/:id/outcome",
  requireAuth,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = RecordCaseOutcomeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const userId = req.authedUser!.id;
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
    const [outcome] = await db
      .insert(caseOutcomesTable)
      .values({
        caseId: id,
        outcome: parsed.data.outcome,
        notes: parsed.data.notes ?? null,
        photoUrl: parsed.data.photoUrl ?? null,
        reportedByUserId: userId,
      })
      .returning();
    await db
      .update(casesTable)
      .set({ stage: "invoiced" })
      .where(eq(casesTable.id, id));
    await db.insert(stageEventsTable).values({
      caseId: id,
      fromStage: c.stage,
      toStage: "invoiced",
      byUserId: userId,
      notes: `Outcome: ${parsed.data.outcome}`,
    });
    res.status(201).json(outcomeOut(outcome, req.authedUser!.name));
  },
);

router.post(
  "/cases/:id/remake",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = CreateRemakeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const userId = req.authedUser!.id;
    const [parent] = await db
      .select()
      .from(casesTable)
      .where(and(eq(casesTable.id, id), eq(casesTable.labId, labId)));
    if (!parent) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const caseNumber = await nextCaseNumber(labId);
    const [remake] = await db
      .insert(casesTable)
      .values({
        labId,
        caseNumber,
        dentistClientId: parent.dentistClientId,
        productId: parent.productId,
        patientInitials: parent.patientInitials,
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        stage: "received",
        isRemake: true,
        parentCaseId: parent.id,
        remakeReasonCode: parsed.data.reasonCode,
        remakeReasonNote: parsed.data.reasonNote ?? null,
        notes: parsed.data.notes ?? null,
        priority: "rescue",
      })
      .returning();
    // Copy tooth records
    const teeth = await db
      .select()
      .from(toothRecordsTable)
      .where(eq(toothRecordsTable.caseId, parent.id));
    if (teeth.length) {
      await db.insert(toothRecordsTable).values(
        teeth.map((t) => ({
          caseId: remake.id,
          toothNumberFdi: t.toothNumberFdi,
          restorationType: t.restorationType,
          shadeSystem: t.shadeSystem,
          shadeCode: t.shadeCode,
          marginDesign: t.marginDesign,
        })),
      );
    }
    await db.insert(stageEventsTable).values({
      caseId: remake.id,
      fromStage: null,
      toStage: "received",
      byUserId: userId,
      notes: `Remake of ${parent.caseNumber} (${parsed.data.reasonCode})`,
    });
    await db
      .update(casesTable)
      .set({ stage: "remake" })
      .where(eq(casesTable.id, parent.id));
    await db.insert(stageEventsTable).values({
      caseId: parent.id,
      fromStage: parent.stage,
      toStage: "remake",
      byUserId: userId,
      notes: `Remake created as ${remake.caseNumber}`,
    });
    res.status(201).json(caseOut(remake));
  },
);

export default router;
