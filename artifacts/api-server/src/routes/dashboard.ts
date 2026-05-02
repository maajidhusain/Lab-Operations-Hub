import { Router, type IRouter } from "express";
import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import {
  db,
  casesTable,
  invoicesTable,
  caseOutcomesTable,
  stageEventsTable,
  labsTable,
  usersTable,
} from "@workspace/db";
import { requireLabStaff } from "../lib/auth";
import { buildListItems } from "../lib/case-helpers";
import { stageEventOut } from "../lib/serializers";

const router: IRouter = Router();

const OPEN_STAGES = [
  "new",
  "awaiting_clarification",
  "design_cad",
  "in_production",
  "qc",
  "shipped",
];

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

  const [clarifItems, dueSoonItems] = await Promise.all([
    buildListItems(clarificationCases, labId),
    buildListItems(dueSoonCases, labId),
  ]);

  res.json({
    labName: lab?.name ?? "Lab",
    labLogoUrl: lab?.logoUrl ?? null,
    totalOpenCases: open.length,
    clarificationsPending: clarificationCases.length,
    dueToday,
    overdue,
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
    recentActivity: recent.map((s) =>
      stageEventOut(s, actorMap.get(s.byUserId) ?? "—"),
    ),
  });
});

void and;
void gte;
void lte;

export default router;
