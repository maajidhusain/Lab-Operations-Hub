import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import bcrypt from "bcryptjs";
import {
  db,
  dentistClientsTable,
  casesTable,
  invoicesTable,
  caseOutcomesTable,
  usersTable,
} from "@workspace/db";
import { CreateDentistBody, UpdateDentistBody } from "@workspace/api-zod";
import { requireLabStaff } from "../lib/auth";
import { dentistOut } from "../lib/serializers";

const router: IRouter = Router();

const OPEN_STAGES = [
  "new",
  "awaiting_clarification",
  "design_cad",
  "in_production",
  "qc",
  "shipped",
];

async function statsFor(dentists: { id: number }[], labId: number) {
  if (!dentists.length) return new Map<number, ReturnType<typeof emptyStats>>();
  const ids = dentists.map((d) => d.id);

  const cases = await db
    .select({
      id: casesTable.id,
      dentistClientId: casesTable.dentistClientId,
      stage: casesTable.stage,
      isRemake: casesTable.isRemake,
    })
    .from(casesTable)
    .where(
      and(eq(casesTable.labId, labId), inArray(casesTable.dentistClientId, ids)),
    );

  const outcomes = await db
    .select({
      caseId: caseOutcomesTable.caseId,
      outcome: caseOutcomesTable.outcome,
    })
    .from(caseOutcomesTable)
    .innerJoin(casesTable, eq(caseOutcomesTable.caseId, casesTable.id))
    .where(
      and(eq(casesTable.labId, labId), inArray(casesTable.dentistClientId, ids)),
    );

  const invoices = await db
    .select({
      dentistClientId: invoicesTable.dentistClientId,
      total: invoicesTable.total,
      status: invoicesTable.status,
    })
    .from(invoicesTable)
    .where(
      and(
        eq(invoicesTable.labId, labId),
        inArray(invoicesTable.dentistClientId, ids),
      ),
    );

  const map = new Map<number, ReturnType<typeof emptyStats>>();
  for (const id of ids) map.set(id, emptyStats());

  for (const c of cases) {
    const s = map.get(c.dentistClientId)!;
    s.totalCases++;
    if (OPEN_STAGES.includes(c.stage)) s.openCases++;
    if (c.isRemake) s.remakeCount++;
  }
  const outcomesByCase = new Map<number, string>();
  for (const o of outcomes) outcomesByCase.set(o.caseId, o.outcome);
  for (const c of cases) {
    const o = outcomesByCase.get(c.id);
    if (o) {
      const s = map.get(c.dentistClientId)!;
      s.outcomeCount++;
      if (o === "seated_well" || o === "minor_adjustment") s.firstPassCount++;
    }
  }
  for (const inv of invoices) {
    const s = map.get(inv.dentistClientId)!;
    const total = Number(inv.total);
    if (inv.status === "paid") s.lifetimeRevenue += total;
    if (inv.status === "sent" || inv.status === "overdue")
      s.outstandingBalance += total;
  }
  for (const s of map.values()) {
    s.remakeRate = s.totalCases ? s.remakeCount / s.totalCases : 0;
    s.firstPassFitRate = s.outcomeCount ? s.firstPassCount / s.outcomeCount : 0;
  }
  return map;
}

function emptyStats() {
  return {
    totalCases: 0,
    openCases: 0,
    remakeCount: 0,
    outcomeCount: 0,
    firstPassCount: 0,
    remakeRate: 0,
    firstPassFitRate: 0,
    lifetimeRevenue: 0,
    outstandingBalance: 0,
  };
}

router.get("/dentists", requireLabStaff, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const rows = await db
    .select()
    .from(dentistClientsTable)
    .where(eq(dentistClientsTable.labId, labId));
  const stats = await statsFor(rows, labId);
  const result = rows.map((d) => {
    const s = stats.get(d.id) ?? emptyStats();
    return {
      ...dentistOut(d),
      totalCases: s.totalCases,
      openCases: s.openCases,
      remakeCount: s.remakeCount,
      remakeRate: Number(s.remakeRate.toFixed(3)),
      firstPassFitRate: Number(s.firstPassFitRate.toFixed(3)),
      lifetimeRevenue: Number(s.lifetimeRevenue.toFixed(2)),
      outstandingBalance: Number(s.outstandingBalance.toFixed(2)),
    };
  });
  result.sort((a, b) => b.remakeRate - a.remakeRate || b.totalCases - a.totalCases);
  res.json(result);
});

router.get("/dentists/:id", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
  );
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const labId = req.authedUser!.labId;
  const [d] = await db
    .select()
    .from(dentistClientsTable)
    .where(
      and(eq(dentistClientsTable.id, id), eq(dentistClientsTable.labId, labId)),
    );
  if (!d) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const stats = await statsFor([{ id: d.id }], labId);
  const s = stats.get(d.id) ?? emptyStats();
  res.json({
    ...dentistOut(d),
    totalCases: s.totalCases,
    openCases: s.openCases,
    remakeCount: s.remakeCount,
    remakeRate: Number(s.remakeRate.toFixed(3)),
    firstPassFitRate: Number(s.firstPassFitRate.toFixed(3)),
    lifetimeRevenue: Number(s.lifetimeRevenue.toFixed(2)),
    outstandingBalance: Number(s.outstandingBalance.toFixed(2)),
  });
});

router.post("/dentists", requireLabStaff, async (req, res): Promise<void> => {
  const parsed = CreateDentistBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const [d] = await db
    .insert(dentistClientsTable)
    .values({
      labId,
      practiceName: parsed.data.practiceName,
      dentistName: parsed.data.dentistName,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone ?? null,
      paymentTerms: parsed.data.paymentTerms,
    })
    .returning();
  // Auto-provision a portal user for this dentist
  const [portalUser] = await db
    .insert(usersTable)
    .values({
      labId,
      email: parsed.data.email.toLowerCase(),
      passwordHash: await bcrypt.hash("demo", 10),
      name: parsed.data.dentistName,
      role: "dentist",
      dentistClientId: d.id,
    })
    .onConflictDoNothing()
    .returning();
  if (portalUser) {
    await db
      .update(dentistClientsTable)
      .set({ dentistUserId: portalUser.id })
      .where(eq(dentistClientsTable.id, d.id));
  }
  res.status(201).json(dentistOut(d));
});

router.patch("/dentists/:id", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(
    Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
  );
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateDentistBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const update: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined && v !== null) update[k] = v;
  }
  // Allow explicit nulling of preferences/phone
  if (parsed.data.preferences === null) update.preferences = null;
  if (parsed.data.phone === null) update.phone = null;
  if (parsed.data.acceptsDentistCad === false)
    update.acceptsDentistCad = false;

  const [d] = await db
    .update(dentistClientsTable)
    .set(update)
    .where(
      and(eq(dentistClientsTable.id, id), eq(dentistClientsTable.labId, labId)),
    )
    .returning();
  if (!d) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(dentistOut(d));
});

export default router;
