import { Router, type IRouter } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  invoicesTable,
  dentistClientsTable,
} from "@workspace/db";
import {
  ListInvoicesQueryParams,
  UpdateInvoiceBody,
} from "@workspace/api-zod";
import { requireLabStaff } from "../lib/auth";
import { invoiceOut, dentistOut } from "../lib/serializers";

const router: IRouter = Router();

router.get("/invoices", requireLabStaff, async (req, res): Promise<void> => {
  const parsed = ListInvoicesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const conds = [eq(invoicesTable.labId, labId)];
  if (parsed.data.status)
    conds.push(eq(invoicesTable.status, parsed.data.status));
  const rows = await db
    .select()
    .from(invoicesTable)
    .where(and(...conds))
    .orderBy(desc(invoicesTable.createdAt));
  const dentistIds = [...new Set(rows.map((r) => r.dentistClientId))];
  const dentists = dentistIds.length
    ? await db
        .select()
        .from(dentistClientsTable)
        .where(and(inArray(dentistClientsTable.id, dentistIds), eq(dentistClientsTable.labId, labId)))
    : [];
  const dMap = new Map(dentists.map((d) => [d.id, d]));
  res.json(
    rows.map((i) => {
      const d = dMap.get(i.dentistClientId);
      return {
        ...invoiceOut(i),
        dentistClientId: i.dentistClientId,
        practiceName: d?.practiceName ?? "—",
        dentistName: d?.dentistName ?? "—",
        caseCount: i.lineItems?.length ?? 0,
      };
    }),
  );
});

router.get("/invoices/:id", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
  );
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const labId = req.authedUser!.labId;
  const [inv] = await db
    .select()
    .from(invoicesTable)
    .where(and(eq(invoicesTable.id, id), eq(invoicesTable.labId, labId)));
  if (!inv) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const [dentist] = await db
    .select()
    .from(dentistClientsTable)
    .where(and(eq(dentistClientsTable.id, inv.dentistClientId), eq(dentistClientsTable.labId, labId)));
  res.json({
    invoice: invoiceOut(inv),
    dentist: dentistOut(dentist),
    lineItems: (inv.lineItems ?? []).map((li, idx) => ({
      id: idx + 1,
      caseId: li.caseId,
      caseNumber: li.caseNumber,
      description: li.description,
      quantity: 1,
      unitPrice: li.amount,
      total: li.amount,
    })),
  });
});

router.patch(
  "/invoices/:id",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = UpdateInvoiceBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const labId = req.authedUser!.labId;
    const update: Record<string, unknown> = { status: parsed.data.status };
    if (parsed.data.status === "sent") update.sentAt = new Date();
    if (parsed.data.status === "paid") update.paidAt = new Date();
    const [inv] = await db
      .update(invoicesTable)
      .set(update)
      .where(and(eq(invoicesTable.id, id), eq(invoicesTable.labId, labId)))
      .returning();
    if (!inv) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const [dentist] = await db
      .select()
      .from(dentistClientsTable)
      .where(and(eq(dentistClientsTable.id, inv.dentistClientId), eq(dentistClientsTable.labId, labId)));
    res.json({
      invoice: invoiceOut(inv),
      dentist: dentistOut(dentist),
      lineItems: (inv.lineItems ?? []).map((li, idx) => ({
        id: idx + 1,
        caseId: li.caseId,
        caseNumber: li.caseNumber,
        description: li.description,
        quantity: 1,
        unitPrice: li.amount,
        total: li.amount,
      })),
    });
  },
);

export default router;
