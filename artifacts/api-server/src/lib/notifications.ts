import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  casesTable,
  productsTable,
  dentistClientsTable,
  stageEventsTable,
  labsTable,
  slaNotificationsTable,
  slaAlertStateTable,
  labNotificationPrefsTable,
  DEFAULT_SLA_NOTIFICATION_PREFS,
  type SlaNotificationPrefsJson,
  type SlaNotification,
} from "@workspace/db";
import { logger } from "./logger";
import { computeSlaStatus, type SlaStatus } from "./sla-helpers";
import { getLabSlaConfig } from "./case-helpers";

const OPEN_STAGES = ["received", "awaiting_clarification", "in_production", "qa"];
const DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function getLabNotificationPrefs(
  labId: number,
): Promise<SlaNotificationPrefsJson> {
  const [row] = await db
    .select()
    .from(labNotificationPrefsTable)
    .where(eq(labNotificationPrefsTable.labId, labId));
  if (!row) return { ...DEFAULT_SLA_NOTIFICATION_PREFS };
  return { ...DEFAULT_SLA_NOTIFICATION_PREFS, ...row.prefs };
}

export async function upsertLabNotificationPrefs(
  labId: number,
  prefs: SlaNotificationPrefsJson,
): Promise<SlaNotificationPrefsJson> {
  const existing = await db
    .select({ id: labNotificationPrefsTable.id })
    .from(labNotificationPrefsTable)
    .where(eq(labNotificationPrefsTable.labId, labId));
  if (existing.length) {
    await db
      .update(labNotificationPrefsTable)
      .set({ prefs, updatedAt: new Date() })
      .where(eq(labNotificationPrefsTable.labId, labId));
  } else {
    await db.insert(labNotificationPrefsTable).values({ labId, prefs });
  }
  return prefs;
}

export type EvaluateResult = {
  evaluated: number;
  newAlerts: number;
};

export async function evaluateLabSla(labId: number): Promise<EvaluateResult> {
  const prefs = await getLabNotificationPrefs(labId);
  if (!prefs.inAppEnabled) {
    return { evaluated: 0, newAlerts: 0 };
  }

  const cases = await db
    .select()
    .from(casesTable)
    .where(eq(casesTable.labId, labId));
  const open = cases.filter((c) => OPEN_STAGES.includes(c.stage));
  if (open.length === 0) {
    return { evaluated: 0, newAlerts: 0 };
  }

  const productIds = [...new Set(open.map((c) => c.productId))];
  const caseIds = open.map((c) => c.id);
  const dentistIds = [...new Set(open.map((c) => c.dentistClientId))];

  const [products, dentists, stageEvents, slaConfig] = await Promise.all([
    productIds.length
      ? db.select().from(productsTable).where(inArray(productsTable.id, productIds))
      : Promise.resolve([]),
    dentistIds.length
      ? db
          .select()
          .from(dentistClientsTable)
          .where(inArray(dentistClientsTable.id, dentistIds))
      : Promise.resolve([]),
    db
      .select()
      .from(stageEventsTable)
      .where(inArray(stageEventsTable.caseId, caseIds)),
    getLabSlaConfig(labId),
  ]);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const dentistMap = new Map(dentists.map((d) => [d.id, d]));
  const stageEventsByCase = new Map<number, typeof stageEvents>();
  for (const ev of stageEvents) {
    const arr = stageEventsByCase.get(ev.caseId) ?? [];
    arr.push(ev);
    stageEventsByCase.set(ev.caseId, arr);
  }

  type Candidate = {
    labId: number;
    caseId: number;
    status: SlaStatus;
    reason: string;
    dueAt: Date;
  };
  const candidates: Candidate[] = [];

  for (const c of open) {
    const product = productMap.get(c.productId);
    const evs = stageEventsByCase.get(c.id) ?? [];
    const stageEntry = evs
      .filter((ev) => ev.toStage === c.stage)
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
      .pop();
    const stageEnteredAt = stageEntry ? new Date(stageEntry.at) : c.submittedAt;

    const dentist = dentistMap.get(c.dentistClientId);
    const sla = computeSlaStatus({
      stage: c.stage,
      dueDate: c.dueDate,
      submittedAt: c.submittedAt,
      stageEnteredAt,
      productCategory: product?.category ?? "Crown",
      config: slaConfig,
      clientOverrides: dentist?.slaOverrides ?? null,
    });

    if (sla.status !== "at_risk" && sla.status !== "overdue") continue;
    candidates.push({
      labId,
      caseId: c.id,
      status: sla.status,
      reason: sla.reason,
      dueAt: c.dueDate,
    });
  }

  if (candidates.length === 0) {
    return { evaluated: open.length, newAlerts: 0 };
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - DEDUPE_WINDOW_MS);

  // Atomic rolling-24h dedupe gate. For each (lab, case, status), insert a
  // state row stamped with `lastAlertedAt = now`. On conflict, update the
  // stamp to `now` ONLY IF the existing stamp is older than 24 hours.
  // Postgres' `INSERT ... ON CONFLICT DO UPDATE ... WHERE` evaluates the
  // predicate against the existing row and serializes concurrent inserters,
  // so two simultaneous evaluations within the window will see exactly one
  // RETURNING row total. Rows that did not change (suppressed) are not
  // returned, giving us the exact set of alerts to fire.
  const stateInserts = candidates.map((c) => ({
    labId: c.labId,
    caseId: c.caseId,
    status: c.status,
    lastAlertedAt: now,
  }));

  const fired = await db
    .insert(slaAlertStateTable)
    .values(stateInserts)
    .onConflictDoUpdate({
      target: [
        slaAlertStateTable.labId,
        slaAlertStateTable.caseId,
        slaAlertStateTable.status,
      ],
      set: { lastAlertedAt: now },
      setWhere: sql`${slaAlertStateTable.lastAlertedAt} <= ${cutoff}`,
    })
    .returning({
      caseId: slaAlertStateTable.caseId,
      status: slaAlertStateTable.status,
    });

  if (fired.length === 0) {
    return { evaluated: open.length, newAlerts: 0 };
  }

  const firedSet = new Set(fired.map((r) => `${r.caseId}:${r.status}`));
  const toLog = candidates.filter((c) =>
    firedSet.has(`${c.caseId}:${c.status}`),
  );

  await db.insert(slaNotificationsTable).values(
    toLog.map((c) => ({
      labId: c.labId,
      caseId: c.caseId,
      status: c.status,
      reason: c.reason,
      dueAt: c.dueAt,
    })),
  );

  return { evaluated: open.length, newAlerts: toLog.length };
}

export async function listLabNotifications(
  labId: number,
  opts?: { limit?: number; unreadOnly?: boolean },
): Promise<SlaNotification[]> {
  const conds = [eq(slaNotificationsTable.labId, labId)];
  // Push `unreadOnly` into the SQL predicate so `limit` is applied after
  // filtering — otherwise we could silently drop older unread rows.
  if (opts?.unreadOnly) {
    conds.push(sql`${slaNotificationsTable.readAt} IS NULL`);
    conds.push(eq(slaNotificationsTable.dismissed, false));
  }
  const rows = await db
    .select()
    .from(slaNotificationsTable)
    .where(and(...conds))
    .orderBy(desc(slaNotificationsTable.createdAt))
    .limit(opts?.limit ?? 50);
  return rows;
}

// Authoritative count across all rows for a lab; used for the bell badge so
// it cannot under-report when there are more unread items than the page size.
export async function countUnreadLabNotifications(labId: number): Promise<number> {
  const rows = await db
    .select({
      readAt: slaNotificationsTable.readAt,
      dismissed: slaNotificationsTable.dismissed,
    })
    .from(slaNotificationsTable)
    .where(eq(slaNotificationsTable.labId, labId));
  return rows.filter((r) => r.readAt == null && !r.dismissed).length;
}

let schedulerStarted = false;
const lastEvaluatedByLab = new Map<number, number>();

// Tick every minute; for each lab decide whether enough time has elapsed
// since the last evaluation according to that lab's recheckIntervalMinutes
// preference. This way the persisted preference actually controls cadence.
const SCHEDULER_TICK_MS = 60 * 1000;

export function startSlaNotificationScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const tick = async () => {
    try {
      const labs = await db.select({ id: labsTable.id }).from(labsTable);
      const now = Date.now();
      for (const lab of labs) {
        try {
          const prefs = await getLabNotificationPrefs(lab.id);
          const intervalMs =
            Math.max(1, prefs.recheckIntervalMinutes) * 60 * 1000;
          const last = lastEvaluatedByLab.get(lab.id) ?? 0;
          if (now - last < intervalMs) continue;
          lastEvaluatedByLab.set(lab.id, now);
          const result = await evaluateLabSla(lab.id);
          if (result.newAlerts > 0) {
            logger.info(
              { labId: lab.id, ...result },
              "SLA notification evaluation produced new alerts",
            );
          }
        } catch (err) {
          logger.error({ err, labId: lab.id }, "SLA evaluation failed for lab");
        }
      }
    } catch (err) {
      logger.error({ err }, "SLA scheduler tick failed");
    }
  };

  setTimeout(() => {
    void tick();
    setInterval(() => void tick(), SCHEDULER_TICK_MS);
  }, 60 * 1000);

  logger.info(
    { tickSeconds: SCHEDULER_TICK_MS / 1000 },
    "SLA notification scheduler started (per-lab interval honored)",
  );
}

export function fireAndForgetEvaluate(labId: number): void {
  evaluateLabSla(labId).catch((err) =>
    logger.error({ err, labId }, "Background SLA evaluate failed"),
  );
}
