import { Router, type IRouter } from "express";
import { randomBytes } from "crypto";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import bcrypt from "bcryptjs";
import {
  db,
  dentistClientsTable,
  dentistPreferencesTable,
  casesTable,
  invoicesTable,
  caseOutcomesTable,
  caseMessagesTable,
  stageEventsTable,
  usersTable,
  prescriptionsTable,
} from "@workspace/db";

const REMAKE_REASON_LABELS: Record<string, string> = {
  poor_impression: "Poor Impression / Scan",
  bite_issue: "Bite Issue",
  shade_mismatch: "Shade Mismatch",
  fit_proximal: "Fit \u2013 Proximal",
  fit_occlusal: "Fit \u2013 Occlusal",
  fracture_breakage: "Fracture / Breakage",
  patient_preference: "Patient Preference",
  lab_error: "Lab Error",
  open_margin: "Open Margin",
  open_contact: "Open Contact",
  other: "Other",
};
import {
  CreateDentistBody,
  UpdateDentistBody,
  CreateDentistPreferenceBody,
  UpdateDentistPreferenceBody,
} from "@workspace/api-zod";
import { requireLabStaff } from "../lib/auth";
import { dentistOut } from "../lib/serializers";

const router: IRouter = Router();

const OPEN_STAGES = [
  "received",
  "awaiting_clarification",
  "in_production",
  "qa",
  "shipped",
];

async function statsFor(dentists: { id: number }[], labId: number) {
  if (!dentists.length) return new Map<number, ReturnType<typeof emptyStats>>();
  const ids = dentists.map((d) => d.id);

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const cases = await db
    .select({
      id: casesTable.id,
      dentistClientId: casesTable.dentistClientId,
      stage: casesTable.stage,
      isRemake: casesTable.isRemake,
      submittedAt: casesTable.submittedAt,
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
      paidAt: invoicesTable.paidAt,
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
    if (c.submittedAt >= startOfMonth) s.casesThisMonth++;
    else if (c.submittedAt >= startOfLastMonth) s.casesLastMonth++;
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
    if (inv.status === "paid") {
      s.lifetimeRevenue += total;
      if (inv.paidAt && inv.paidAt >= startOfMonth)
        s.revenueThisMonth += total;
      else if (inv.paidAt && inv.paidAt >= startOfLastMonth)
        s.revenueLastMonth += total;
    }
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
    revenueThisMonth: 0,
    revenueLastMonth: 0,
    casesThisMonth: 0,
    casesLastMonth: 0,
  };
}

function growthPct(current: number, prior: number): number | null {
  if (prior === 0) return current > 0 ? null : 0;
  return Number((((current - prior) / prior) * 100).toFixed(1));
}

router.get("/dentists", requireLabStaff, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const includeInactive = req.query.includeInactive === "true";
  const where = includeInactive
    ? eq(dentistClientsTable.labId, labId)
    : and(
        eq(dentistClientsTable.labId, labId),
        eq(dentistClientsTable.isActive, true),
      );
  const rows = await db.select().from(dentistClientsTable).where(where);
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
      revenueThisMonth: Number(s.revenueThisMonth.toFixed(2)),
      revenueLastMonth: Number(s.revenueLastMonth.toFixed(2)),
      revenueGrowthPct: growthPct(s.revenueThisMonth, s.revenueLastMonth),
      casesThisMonth: s.casesThisMonth,
      casesLastMonth: s.casesLastMonth,
      casesGrowthPct: growthPct(s.casesThisMonth, s.casesLastMonth),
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
    revenueThisMonth: Number(s.revenueThisMonth.toFixed(2)),
    revenueLastMonth: Number(s.revenueLastMonth.toFixed(2)),
    revenueGrowthPct: growthPct(s.revenueThisMonth, s.revenueLastMonth),
    casesThisMonth: s.casesThisMonth,
    casesLastMonth: s.casesLastMonth,
    casesGrowthPct: growthPct(s.casesThisMonth, s.casesLastMonth),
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
      addressLine1: parsed.data.addressLine1 ?? null,
      addressLine2: parsed.data.addressLine2 ?? null,
      city: parsed.data.city ?? null,
      state: parsed.data.state ?? null,
      zip: parsed.data.zip ?? null,
      country: parsed.data.country ?? null,
    })
    .returning();
  // Auto-provision a portal user for this dentist with a random password.
  // A cryptographically random 32-byte token is hashed and stored so that
  // the account cannot be accessed with any guessable default credential.
  // The token is never returned to any caller; the dentist must go through
  // a password-reset flow to activate their account.
  const randomToken = randomBytes(32).toString("hex");
  const [portalUser] = await db
    .insert(usersTable)
    .values({
      labId,
      email: parsed.data.email.toLowerCase(),
      passwordHash: await bcrypt.hash(randomToken, 10),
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

const ALL_STAGES = [
  "received",
  "awaiting_clarification",
  "in_production",
  "qa",
  "shipped",
  "invoiced",
];

router.get(
  "/dentists/:id/dashboard",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const id = Number(
      Array.isArray(req.params.id) ? req.params.id[0] : req.params.id,
    );
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const labId = req.authedUser!.labId;
    const [dentist] = await db
      .select()
      .from(dentistClientsTable)
      .where(
        and(
          eq(dentistClientsTable.id, id),
          eq(dentistClientsTable.labId, labId),
        ),
      );
    if (!dentist) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const cases = await db
      .select()
      .from(casesTable)
      .where(
        and(
          eq(casesTable.labId, labId),
          eq(casesTable.dentistClientId, id),
        ),
      );
    const caseIds = cases.map((c) => c.id);

    const invoices = await db
      .select()
      .from(invoicesTable)
      .where(
        and(
          eq(invoicesTable.labId, labId),
          eq(invoicesTable.dentistClientId, id),
        ),
      );

    const outcomes = caseIds.length
      ? await db
          .select()
          .from(caseOutcomesTable)
          .where(inArray(caseOutcomesTable.caseId, caseIds))
      : [];

    const stageEvents = caseIds.length
      ? await db
          .select()
          .from(stageEventsTable)
          .where(inArray(stageEventsTable.caseId, caseIds))
          .orderBy(desc(stageEventsTable.at))
          .limit(20)
      : [];

    const messages = caseIds.length
      ? await db
          .select()
          .from(caseMessagesTable)
          .where(inArray(caseMessagesTable.caseId, caseIds))
          .orderBy(desc(caseMessagesTable.at))
          .limit(20)
      : [];

    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const open = cases.filter((c) => OPEN_STAGES.includes(c.stage));
    const dueToday = open.filter(
      (c) => c.dueDate >= startOfToday && c.dueDate < endOfToday,
    ).length;
    const overdue = open.filter((c) => c.dueDate < startOfToday).length;

    const stageCountsMap = new Map<string, number>();
    for (const c of cases) {
      stageCountsMap.set(c.stage, (stageCountsMap.get(c.stage) ?? 0) + 1);
    }
    const caseStageCounts = ALL_STAGES.map((stage) => ({
      stage,
      count: stageCountsMap.get(stage) ?? 0,
    }));

    // Quality
    const outcomeCount = outcomes.length;
    const firstPass = outcomes.filter(
      (o) => o.outcome === "seated_well" || o.outcome === "minor_adjustment",
    ).length;
    const remakeCount = cases.filter((c) => c.isRemake).length;
    const firstPassFitRate = outcomeCount ? firstPass / outcomeCount : 0;
    const remakeRate = cases.length ? remakeCount / cases.length : 0;

    // Turnaround time: shipped cases — shippedAt - submittedAt
    const turnaroundDays = cases
      .filter((c) => c.shippedAt && c.submittedAt)
      .map(
        (c) =>
          (c.shippedAt!.getTime() - c.submittedAt.getTime()) /
          (24 * 60 * 60 * 1000),
      );
    const averageTurnaroundDays = turnaroundDays.length
      ? turnaroundDays.reduce((a, b) => a + b, 0) / turnaroundDays.length
      : 0;

    // Sales
    const paidInvoices = invoices.filter((i) => i.status === "paid");
    const revenueThisMonth = paidInvoices
      .filter((i) => i.paidAt && i.paidAt >= startOfMonth)
      .reduce((s, i) => s + Number(i.total), 0);
    const outstandingAr = invoices
      .filter((i) => i.status === "sent" || i.status === "overdue")
      .reduce((s, i) => s + Number(i.total), 0);
    const invoiceCount = invoices.length;
    const totalInvoiceAmount = invoices.reduce(
      (s, i) => s + Number(i.total),
      0,
    );
    const averageInvoiceValue = invoiceCount
      ? totalInvoiceAmount / invoiceCount
      : 0;

    // 6-month revenue series (paid invoices grouped by paidAt month)
    const months: { key: string; label: string; start: Date; end: Date }[] = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = start.toLocaleString(undefined, {
        month: "short",
        year: "2-digit",
      });
      months.push({
        key: `${start.getFullYear()}-${start.getMonth()}`,
        label,
        start,
        end,
      });
    }
    const revenueSeries = months.map((m) => {
      const revenue = paidInvoices
        .filter((i) => i.paidAt && i.paidAt >= m.start && i.paidAt < m.end)
        .reduce((s, i) => s + Number(i.total), 0);
      return { month: m.label, revenue: Number(revenue.toFixed(2)) };
    });

    // Per-technician stats (only for this practice's cases)
    const techMap = new Map<
      number,
      { caseCount: number; outcomeCount: number; firstPass: number }
    >();
    const outcomeByCase = new Map<number, string>();
    for (const o of outcomes) outcomeByCase.set(o.caseId, o.outcome);
    for (const c of cases) {
      if (c.assignedTechnicianId == null) continue;
      const t = techMap.get(c.assignedTechnicianId) ?? {
        caseCount: 0,
        outcomeCount: 0,
        firstPass: 0,
      };
      t.caseCount++;
      const o = outcomeByCase.get(c.id);
      if (o) {
        t.outcomeCount++;
        if (o === "seated_well" || o === "minor_adjustment") t.firstPass++;
      }
      techMap.set(c.assignedTechnicianId, t);
    }
    const techIds = [...techMap.keys()];
    const techUsers = techIds.length
      ? await db
          .select()
          .from(usersTable)
          .where(inArray(usersTable.id, techIds))
      : [];
    const techNameMap = new Map(techUsers.map((u) => [u.id, u.name]));
    const technicians = [...techMap.entries()]
      .map(([techId, s]) => ({
        technicianId: techId,
        technicianName: techNameMap.get(techId) ?? "—",
        caseCount: s.caseCount,
        firstPassFitRate: s.outcomeCount
          ? Number((s.firstPass / s.outcomeCount).toFixed(3))
          : 0,
      }))
      .sort((a, b) => b.caseCount - a.caseCount);

    // Recent activity: merge stage events + messages
    const caseInfoMap = new Map(
      cases.map((c) => [
        c.id,
        { caseNumber: c.caseNumber, patientInitials: c.patientInitials },
      ]),
    );
    const allActorIds = [
      ...new Set([
        ...stageEvents.map((s) => s.byUserId),
        ...messages.map((m) => m.senderUserId),
      ]),
    ];
    const actors = allActorIds.length
      ? await db
          .select()
          .from(usersTable)
          .where(inArray(usersTable.id, allActorIds))
      : [];
    const actorNameMap = new Map(actors.map((a) => [a.id, a.name]));

    const stageActivity = stageEvents.map((s) => {
      const info = caseInfoMap.get(s.caseId);
      return {
        id: `stage-${s.id}`,
        type: "stage_event" as const,
        caseId: s.caseId,
        caseNumber: info?.caseNumber ?? "—",
        patientInitials: info?.patientInitials ?? "—",
        actorName: actorNameMap.get(s.byUserId) ?? "—",
        summary: `Moved case to ${s.toStage.replace(/_/g, " ")}`,
        toStage: s.toStage,
        at: s.at.toISOString(),
      };
    });
    const messageActivity = messages.map((m) => {
      const info = caseInfoMap.get(m.caseId);
      const preview = m.body.length > 80 ? `${m.body.slice(0, 80)}…` : m.body;
      return {
        id: `msg-${m.id}`,
        type: "message" as const,
        caseId: m.caseId,
        caseNumber: info?.caseNumber ?? "—",
        patientInitials: info?.patientInitials ?? "—",
        actorName: actorNameMap.get(m.senderUserId) ?? "—",
        summary: m.isClarificationRequest
          ? `Clarification: ${preview}`
          : preview,
        toStage: null,
        at: m.at.toISOString(),
      };
    });
    const recentActivity = [...stageActivity, ...messageActivity]
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 12);

    // 90-day remake scorecard
    const cutoff90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const practice90Cases = cases.filter((c) => c.submittedAt >= cutoff90);
    const practice90Remakes = practice90Cases.filter((c) => c.isRemake);
    const practiceRate =
      practice90Cases.length > 0
        ? practice90Remakes.length / practice90Cases.length
        : 0;

    // Lab-wide 90-day stats
    const allLab90Cases = await db
      .select({
        id: casesTable.id,
        isRemake: casesTable.isRemake,
        remakeReasonCode: casesTable.remakeReasonCode,
      })
      .from(casesTable)
      .where(
        and(
          eq(casesTable.labId, labId),
          gte(casesTable.submittedAt, cutoff90),
        ),
      );
    const labRemakeCount = allLab90Cases.filter((c) => c.isRemake).length;
    const labRate =
      allLab90Cases.length > 0 ? labRemakeCount / allLab90Cases.length : 0;

    const FLAG_MULTIPLIER = 1.5;
    const FLAG_MIN_CASES = 5;
    const isFlagged =
      practice90Cases.length >= FLAG_MIN_CASES &&
      labRate > 0 &&
      practiceRate >= FLAG_MULTIPLIER * labRate;

    // Reason breakdown for this practice's 90-day remakes
    const reasonCountMap = new Map<string, number>();
    for (const c of practice90Remakes) {
      const code = c.remakeReasonCode ?? "other";
      reasonCountMap.set(code, (reasonCountMap.get(code) ?? 0) + 1);
    }
    const totalRemakes = practice90Remakes.length;
    const reasonBreakdown = [...reasonCountMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([reasonCode, count]) => ({
        reasonCode,
        label: REMAKE_REASON_LABELS[reasonCode] ?? reasonCode,
        count,
        pct: totalRemakes > 0 ? Math.round((count / totalRemakes) * 100) : 0,
      }));

    const remake90Day = {
      practiceCases: practice90Cases.length,
      practiceRemakes: totalRemakes,
      practiceRate: Number(practiceRate.toFixed(3)),
      labCases: allLab90Cases.length,
      labRemakes: labRemakeCount,
      labRate: Number(labRate.toFixed(3)),
      isFlagged,
      reasonBreakdown,
    };

    // Preference activity (last 90 days)
    const prescriptions90 = caseIds.length
      ? await db
          .select()
          .from(prescriptionsTable)
          .where(
            and(
              inArray(prescriptionsTable.caseId, caseIds),
              gte(prescriptionsTable.createdAt, cutoff90),
            ),
          )
      : [];

    let totalAutoFills = 0;
    let totalConflicts = 0;
    const casesWithPreferencesSet = new Set<number>();
    const categoryMap = new Map<
      string,
      { autoFills: number; conflicts: number }
    >();
    const conflictRuleMap = new Map<
      number,
      { category: string; rule: string; conflictCount: number }
    >();
    for (const p of prescriptions90) {
      const applied = p.appliedPreferences ?? [];
      if (applied.length > 0) casesWithPreferencesSet.add(p.caseId);
      for (const a of applied) {
        const cat = categoryMap.get(a.category) ?? {
          autoFills: 0,
          conflicts: 0,
        };
        if (a.action === "prefilled") {
          totalAutoFills++;
          cat.autoFills++;
        } else if (a.action === "conflict") {
          totalConflicts++;
          cat.conflicts++;
          const existing = conflictRuleMap.get(a.preferenceId) ?? {
            category: a.category,
            rule: a.rule,
            conflictCount: 0,
          };
          existing.conflictCount++;
          existing.rule = a.rule;
          existing.category = a.category;
          conflictRuleMap.set(a.preferenceId, existing);
        }
        categoryMap.set(a.category, cat);
      }
    }
    const byCategory = [...categoryMap.entries()]
      .map(([category, s]) => ({
        category,
        autoFills: s.autoFills,
        conflicts: s.conflicts,
      }))
      .sort(
        (a, b) =>
          b.autoFills + b.conflicts - (a.autoFills + a.conflicts),
      );
    const topConflictedRules = [...conflictRuleMap.entries()]
      .map(([preferenceId, v]) => ({
        preferenceId,
        category: v.category,
        rule: v.rule,
        conflictCount: v.conflictCount,
      }))
      .sort((a, b) => b.conflictCount - a.conflictCount)
      .slice(0, 5);

    const preferenceActivity90Day = {
      totalAutoFills,
      totalConflicts,
      casesWithPreferences: casesWithPreferencesSet.size,
      byCategory,
      topConflictedRules,
    };

    res.json({
      practiceName: dentist.practiceName,
      dentistName: dentist.dentistName,
      revenueThisMonth: Number(revenueThisMonth.toFixed(2)),
      revenueSeries,
      outstandingAr: Number(outstandingAr.toFixed(2)),
      averageInvoiceValue: Number(averageInvoiceValue.toFixed(2)),
      invoiceCount,
      openCases: open.length,
      dueToday,
      overdue,
      totalCasesLifetime: cases.length,
      caseStageCounts,
      firstPassFitRate: Number(firstPassFitRate.toFixed(3)),
      remakeRate: Number(remakeRate.toFixed(3)),
      averageTurnaroundDays: Number(averageTurnaroundDays.toFixed(1)),
      technicians,
      recentActivity,
      remake90Day,
      preferenceActivity90Day,
    });
  },
);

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
  // Allow explicit nulling of preferences/phone/address fields
  if (parsed.data.preferences === null) update.preferences = null;
  if (parsed.data.phone === null) update.phone = null;
  for (const k of [
    "addressLine1",
    "addressLine2",
    "city",
    "state",
    "zip",
    "country",
  ] as const) {
    if (parsed.data[k] === null) update[k] = null;
  }
  if (parsed.data.acceptsDentistCad === false)
    update.acceptsDentistCad = false;
  if ("slaOverrides" in parsed.data) {
    const ov = parsed.data.slaOverrides as
      | { overallTurnaroundDays?: number | null }
      | null
      | undefined;
    if (ov == null) {
      update.slaOverrides = null;
    } else {
      const turn = ov.overallTurnaroundDays;
      if (turn == null) {
        update.slaOverrides = null;
      } else if (
        typeof turn !== "number" ||
        !Number.isFinite(turn) ||
        turn <= 0 ||
        !Number.isInteger(turn)
      ) {
        res.status(400).json({
          error: "slaOverrides.overallTurnaroundDays must be a positive integer",
        });
        return;
      } else {
        update.slaOverrides = { overallTurnaroundDays: turn };
      }
    }
  }
  if (typeof update.email === "string") {
    update.email = (update.email as string).toLowerCase();
  }
  if (parsed.data.isActive === false) {
    update.isActive = false;
    update.deactivatedAt = new Date();
  } else if (parsed.data.isActive === true) {
    update.isActive = true;
    update.deactivatedAt = null;
  }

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
  // Keep the linked portal user in sync with the practice contact info
  if (d.dentistUserId != null) {
    const userPatch: Record<string, unknown> = {};
    if (typeof update.email === "string") userPatch.email = update.email;
    if (typeof update.dentistName === "string")
      userPatch.name = update.dentistName;
    if (Object.keys(userPatch).length > 0) {
      await db
        .update(usersTable)
        .set(userPatch)
        .where(eq(usersTable.id, d.dentistUserId));
    }
  }
  res.json(dentistOut(d));
});

function preferenceOut(p: typeof dentistPreferencesTable.$inferSelect) {
  return {
    id: p.id,
    dentistClientId: p.dentistClientId,
    category: p.category,
    rule: p.rule,
    appliesTo: p.appliesTo ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

router.get("/dentists/:id/preferences", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const labId = req.authedUser!.labId;
  const [d] = await db.select({ id: dentistClientsTable.id, preferences: dentistClientsTable.preferences })
    .from(dentistClientsTable)
    .where(and(eq(dentistClientsTable.id, id), eq(dentistClientsTable.labId, labId)));
  if (!d) { res.status(404).json({ error: "Not found" }); return; }
  const prefs = await db.select().from(dentistPreferencesTable)
    .where(and(eq(dentistPreferencesTable.dentistClientId, id), eq(dentistPreferencesTable.labId, labId)));
  // Lazy migration: if no structured preferences exist yet but legacy free-text does,
  // auto-migrate it to a "general note" row so existing institutional knowledge is preserved.
  if (prefs.length === 0 && d.preferences) {
    const [migrated] = await db.insert(dentistPreferencesTable).values({
      labId,
      dentistClientId: id,
      category: "general note",
      rule: d.preferences,
      appliesTo: null,
    }).returning();
    return void res.json([preferenceOut(migrated)]);
  }
  res.json(prefs.map(preferenceOut));
});

router.post("/dentists/:id/preferences", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  if (!Number.isFinite(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const labId = req.authedUser!.labId;
  const [d] = await db.select({ id: dentistClientsTable.id })
    .from(dentistClientsTable)
    .where(and(eq(dentistClientsTable.id, id), eq(dentistClientsTable.labId, labId)));
  if (!d) { res.status(404).json({ error: "Not found" }); return; }
  const parsed = CreateDentistPreferenceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [pref] = await db.insert(dentistPreferencesTable).values({
    labId,
    dentistClientId: id,
    category: parsed.data.category,
    rule: parsed.data.rule,
    appliesTo: parsed.data.appliesTo ?? null,
  }).returning();
  res.status(201).json(preferenceOut(pref));
});

router.patch("/dentists/:id/preferences/:prefId", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const prefId = Number(Array.isArray(req.params.prefId) ? req.params.prefId[0] : req.params.prefId);
  if (!Number.isFinite(id) || !Number.isFinite(prefId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const labId = req.authedUser!.labId;
  const parsed = UpdateDentistPreferenceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const update: Record<string, unknown> = {};
  if (parsed.data.category != null) update.category = parsed.data.category;
  if (parsed.data.rule != null) update.rule = parsed.data.rule;
  if ("appliesTo" in parsed.data) update.appliesTo = parsed.data.appliesTo ?? null;
  const [pref] = await db.update(dentistPreferencesTable)
    .set(update)
    .where(and(
      eq(dentistPreferencesTable.id, prefId),
      eq(dentistPreferencesTable.dentistClientId, id),
      eq(dentistPreferencesTable.labId, labId),
    ))
    .returning();
  if (!pref) { res.status(404).json({ error: "Not found" }); return; }
  res.json(preferenceOut(pref));
});

router.delete("/dentists/:id/preferences/:prefId", requireLabStaff, async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const prefId = Number(Array.isArray(req.params.prefId) ? req.params.prefId[0] : req.params.prefId);
  if (!Number.isFinite(id) || !Number.isFinite(prefId)) { res.status(400).json({ error: "Invalid id" }); return; }
  const labId = req.authedUser!.labId;
  const deleted = await db.delete(dentistPreferencesTable)
    .where(and(
      eq(dentistPreferencesTable.id, prefId),
      eq(dentistPreferencesTable.dentistClientId, id),
      eq(dentistPreferencesTable.labId, labId),
    ))
    .returning();
  if (!deleted.length) { res.status(404).json({ error: "Not found" }); return; }
  res.status(204).end();
});

export default router;
