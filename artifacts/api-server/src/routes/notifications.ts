import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  slaNotificationsTable,
  casesTable,
  type SlaNotificationPrefsJson,
} from "@workspace/db";
import { requireLabStaff, requireLabAdmin } from "../lib/auth";
import {
  evaluateLabSla,
  getLabNotificationPrefs,
  listLabNotifications,
  countUnreadLabNotifications,
  upsertLabNotificationPrefs,
} from "../lib/notifications";

const router: IRouter = Router();

router.get(
  "/sla-notifications",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const labId = req.authedUser!.labId;
    const unreadOnly = req.query.unreadOnly === "true";
    const limit =
      typeof req.query.limit === "string"
        ? Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50))
        : 50;
    const rows = await listLabNotifications(labId, { limit, unreadOnly });

    const caseIds = [...new Set(rows.map((r) => r.caseId))];
    const cases = caseIds.length
      ? await db
          .select()
          .from(casesTable)
          .where(inArray(casesTable.id, caseIds))
      : [];
    const caseMap = new Map(cases.map((c) => [c.id, c]));

    const items = rows.map((r) => {
      const c = caseMap.get(r.caseId);
      return {
        id: r.id,
        caseId: r.caseId,
        caseNumber: c?.caseNumber ?? "—",
        patientInitials: c?.patientInitials ?? "—",
        status: r.status,
        reason: r.reason,
        dueAt: r.dueAt.toISOString(),
        readAt: r.readAt ? r.readAt.toISOString() : null,
        dismissed: r.dismissed,
        createdAt: r.createdAt.toISOString(),
      };
    });

    // Authoritative unread count across all rows for this lab — independent of
    // the page size — so the bell badge cannot under-report.
    const unreadCount = await countUnreadLabNotifications(labId);
    res.json({ items, unreadCount });
  },
);

router.post(
  "/sla-notifications/mark-all-read",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const labId = req.authedUser!.labId;
    await db
      .update(slaNotificationsTable)
      .set({ readAt: new Date() })
      .where(eq(slaNotificationsTable.labId, labId));
    res.json({ ok: true });
  },
);

router.post(
  "/sla-notifications/:id/read",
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
    const result = await db
      .update(slaNotificationsTable)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(slaNotificationsTable.id, id),
          eq(slaNotificationsTable.labId, labId),
        ),
      )
      .returning();
    if (!result.length) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ ok: true });
  },
);

router.post(
  "/sla-notifications/:id/dismiss",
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
    const result = await db
      .update(slaNotificationsTable)
      .set({ dismissed: true, readAt: new Date() })
      .where(
        and(
          eq(slaNotificationsTable.id, id),
          eq(slaNotificationsTable.labId, labId),
        ),
      )
      .returning();
    if (!result.length) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ ok: true });
  },
);

router.post(
  "/sla-notifications/run",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const labId = req.authedUser!.labId;
    const result = await evaluateLabSla(labId);
    res.json(result);
  },
);

router.get(
  "/notification-prefs",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const labId = req.authedUser!.labId;
    const prefs = await getLabNotificationPrefs(labId);
    res.json(prefs);
  },
);

function validatePrefs(body: unknown): string | null {
  if (!body || typeof body !== "object") return "Body must be an object";
  const b = body as Record<string, unknown>;
  if ("inAppEnabled" in b && typeof b.inAppEnabled !== "boolean")
    return "inAppEnabled must be a boolean";
  if ("recheckIntervalMinutes" in b) {
    const v = b.recheckIntervalMinutes;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 1 || v > 1440)
      return "recheckIntervalMinutes must be between 1 and 1440";
  }
  return null;
}

router.put(
  "/notification-prefs",
  requireLabAdmin,
  async (req, res): Promise<void> => {
    const labId = req.authedUser!.labId;
    const err = validatePrefs(req.body);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const current = await getLabNotificationPrefs(labId);
    const body = req.body as Partial<SlaNotificationPrefsJson>;
    const merged: SlaNotificationPrefsJson = {
      inAppEnabled: body.inAppEnabled ?? current.inAppEnabled,
      recheckIntervalMinutes:
        body.recheckIntervalMinutes ?? current.recheckIntervalMinutes,
    };
    const saved = await upsertLabNotificationPrefs(labId, merged);
    res.json(saved);
  },
);

export default router;
