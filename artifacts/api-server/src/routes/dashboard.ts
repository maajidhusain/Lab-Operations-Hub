import { Router, type IRouter } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import {
  db,
  casesTable,
  dentistClientsTable,
  invoicesTable,
  caseOutcomesTable,
  stageEventsTable,
  labsTable,
  usersTable,
} from "@workspace/db";
import { requireLabStaff } from "../lib/auth";
import { buildListItems, getLabSlaConfig } from "../lib/case-helpers";
import { stageEventOut } from "../lib/serializers";

const router: IRouter = Router();

const OPEN_STAGES = [
  "received",
  "awaiting_clarification",
  "in_production",
  "qa",
  "shipped",
];

const SLA_OPEN_STAGES = ["received", "awaiting_clarification", "in_production", "qa"];

router.get("/dashboard", requireLabStaff, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const [lab] = await db.select().from(labsTable).where(eq(labsTable.id, labId));
  const allCases = await db
    .select()
    .from(casesTable)
    .where(eq(casesTable.labId, labId));
  const open = allCases.filter((c) => OPEN_STAGES.includes(c.stage));

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const dueToday = open.filter(
    (c) => c.dueDate >= startOfToday && c.dueDate < endOfToday,
  ).length;
  const overdue = open.filter((c) => c.dueDate < startOfToday).length;

  const stageCountsMap = new Map<string, number>();
  for (const c of open) {
    stageCountsMap.set(c.stage, (stageCountsMap.get(c.stage) ?? 0) + 1);
  }
  const stageCounts = OPEN_STAGES.map((stage) => ({
    stage,
    count: stageCountsMap.get(stage) ?? 0,
  }));

  const clarificationCases = open.filter(
    (c) => c.stage === "awaiting_clarification",
  );
  const dueSoonCases = open
    .filter(
      (c) =>
        c.dueDate <
        new Date(startOfToday.getTime() + 7 * 24 * 60 * 60 * 1000),
    )
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .slice(0, 8);

  // Outcomes for fit rate
  const caseIds = allCases.map((c) => c.id);
  const outcomes = caseIds.length
    ? await db
        .select()
        .from(caseOutcomesTable)
        .where(inArray(caseOutcomesTable.caseId, caseIds))
    : [];
  const outcomeCount = outcomes.length;
  const firstPass = outcomes.filter(
    (o) => o.outcome === "seated_well" || o.outcome === "minor_adjustment",
  ).length;
  const remakeCount = allCases.filter((c) => c.isRemake).length;

  // Revenue this month
  const invoices = await db
    .select()
    .from(invoicesTable)
    .where(eq(invoicesTable.labId, labId));
  const revenueThisMonth = invoices
    .filter((i) => i.status === "paid" && i.paidAt && i.paidAt >= startOfMonth)
    .reduce((s, i) => s + Number(i.total), 0);
  const outstandingAr = invoices
    .filter((i) => i.status === "sent" || i.status === "overdue")
    .reduce((s, i) => s + Number(i.total), 0);

  // Recent activity
  const recent = caseIds.length
    ? await db
        .select()
        .from(stageEventsTable)
        .where(inArray(stageEventsTable.caseId, caseIds))
        .orderBy(desc(stageEventsTable.at))
        .limit(12)
    : [];
  const actorIds = [...new Set(recent.map((r) => r.byUserId))];
  const actors = actorIds.length
    ? await db.select().from(usersTable).where(inArray(usersTable.id, actorIds))
    : [];
  const actorMap = new Map(actors.map((a) => [a.id, a.name]));

  // SLA computation
  const slaConfig = await getLabSlaConfig(labId);
  const openForSla = open.filter((c) => SLA_OPEN_STAGES.includes(c.stage));

  const [clarifItems, dueSoonItems, slaAlertRaw] = await Promise.all([
    buildListItems(clarificationCases, labId, slaConfig),
    buildListItems(dueSoonCases, labId, slaConfig),
    buildListItems(openForSla, labId, slaConfig),
  ]);

  const slaAlertCases = slaAlertRaw
    .filter((c) => c.slaStatus === "at_risk" || c.slaStatus === "overdue")
    .sort((a, b) => {
      // Overdue before at-risk; within overdue sort by most days overdue descending;
      // within at-risk sort by fewest stage days remaining (most overrun) descending.
      if (a.slaStatus !== b.slaStatus) {
        return a.slaStatus === "overdue" ? -1 : 1;
      }
      if (a.slaStatus === "overdue") {
        return (b.slaOverdueByDays ?? 0) - (a.slaOverdueByDays ?? 0);
      }
      // at_risk: sort by stage overrun (currentStageDays - stageTargetDays) descending
      const aOverrun = (a.slaCurrentStageDays ?? 0) - (a.slaStageTargetDays ?? 0);
      const bOverrun = (b.slaCurrentStageDays ?? 0) - (b.slaStageTargetDays ?? 0);
      return bOverrun - aOverrun;
    });

  const slaOverdue = slaAlertCases.filter((c) => c.slaStatus === "overdue").length;
  const slaAtRisk = slaAlertCases.filter((c) => c.slaStatus === "at_risk").length;

  // Flagged practices (90-day remake rate >= 1.5× lab avg, min 5 cases)
  const cutoff90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const cases90 = allCases.filter((c) => c.submittedAt >= cutoff90);
  const labRemakes90 = cases90.filter((c) => c.isRemake).length;
  const labRate90 = cases90.length > 0 ? labRemakes90 / cases90.length : 0;

  const FLAG_MULTIPLIER = 1.5;
  const FLAG_MIN_CASES = 5;
  const dentists = await db
    .select()
    .from(dentistClientsTable)
    .where(eq(dentistClientsTable.labId, labId));

  const flaggedPractices: Array<{
    dentistClientId: number;
    practiceName: string;
    dentistName: string;
    practiceRate: number;
    labRate: number;
    remakeCount: number;
    totalCases: number;
  }> = [];

  if (labRate90 > 0) {
    for (const d of dentists) {
      const pCases = cases90.filter((c) => c.dentistClientId === d.id);
      if (pCases.length < FLAG_MIN_CASES) continue;
      const pRemakes = pCases.filter((c) => c.isRemake).length;
      const pRate = pRemakes / pCases.length;
      if (pRate >= FLAG_MULTIPLIER * labRate90) {
        flaggedPractices.push({
          dentistClientId: d.id,
          practiceName: d.practiceName,
          dentistName: d.dentistName,
          practiceRate: Number(pRate.toFixed(3)),
          labRate: Number(labRate90.toFixed(3)),
          remakeCount: pRemakes,
          totalCases: pCases.length,
        });
      }
    }
    flaggedPractices.sort((a, b) => b.practiceRate - a.practiceRate);
  }

  res.json({
    labName: lab?.name ?? "Lab",
    labLogoUrl: lab?.logoUrl ?? null,
    totalOpenCases: open.length,
    clarificationsPending: clarificationCases.length,
    dueToday,
    overdue,
    slaAtRisk,
    slaOverdue,
    firstPassFitRate: outcomeCount
      ? Number((firstPass / outcomeCount).toFixed(3))
      : 0,
    remakeRate: allCases.length
      ? Number((remakeCount / allCases.length).toFixed(3))
      : 0,
    revenueThisMonth: Number(revenueThisMonth.toFixed(2)),
    outstandingAr: Number(outstandingAr.toFixed(2)),
    stageCounts,
    clarificationCases: clarifItems,
    dueSoon: dueSoonItems,
    slaAlertCases,
    recentActivity: recent.map((s) =>
      stageEventOut(s, actorMap.get(s.byUserId) ?? "—"),
    ),
    flaggedPractices,
  });
});

export default router;
