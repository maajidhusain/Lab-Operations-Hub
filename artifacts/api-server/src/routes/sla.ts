import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, labSlaConfigTable, DEFAULT_SLA_CONFIG, type SlaConfigJson } from "@workspace/db";
import { requireLabStaff, requireLabAdmin } from "../lib/auth";

const router: IRouter = Router();

async function getOrCreateConfig(labId: number): Promise<SlaConfigJson> {
  const [row] = await db
    .select()
    .from(labSlaConfigTable)
    .where(eq(labSlaConfigTable.labId, labId));
  if (row) return row.config;
  return DEFAULT_SLA_CONFIG;
}

router.get("/sla-config", requireLabStaff, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const config = await getOrCreateConfig(labId);
  res.json(config);
});

function isPositiveInt(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v > 0;
}

function validateSlaBody(body: unknown): string | null {
  if (!body || typeof body !== "object") return "Request body must be an object";
  const b = body as Record<string, unknown>;

  if ("atRiskThresholdPct" in b) {
    const pct = b.atRiskThresholdPct;
    if (typeof pct !== "number" || !Number.isFinite(pct) || pct <= 0 || pct >= 100) {
      return "atRiskThresholdPct must be a number between 1 and 99";
    }
  }

  if ("stageTargetDays" in b) {
    const std = b.stageTargetDays;
    if (!std || typeof std !== "object") return "stageTargetDays must be an object";
    for (const [k, v] of Object.entries(std as Record<string, unknown>)) {
      if (!isPositiveInt(v)) {
        return `stageTargetDays.${k} must be a positive integer`;
      }
    }
  }

  if ("overallTurnaroundByCategory" in b) {
    const otc = b.overallTurnaroundByCategory;
    if (!otc || typeof otc !== "object") return "overallTurnaroundByCategory must be an object";
    for (const [k, v] of Object.entries(otc as Record<string, unknown>)) {
      if (!isPositiveInt(v)) {
        return `overallTurnaroundByCategory.${k} must be a positive integer`;
      }
    }
  }

  return null;
}

router.put("/sla-config", requireLabAdmin, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;

  const validationError = validateSlaBody(req.body);
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  const body = req.body as Partial<SlaConfigJson>;
  const current = await getOrCreateConfig(labId);
  const merged: SlaConfigJson = {
    stageTargetDays: {
      ...current.stageTargetDays,
      ...(body.stageTargetDays ?? {}),
    },
    overallTurnaroundByCategory: {
      ...current.overallTurnaroundByCategory,
      ...(body.overallTurnaroundByCategory ?? {}),
    },
    atRiskThresholdPct:
      typeof body.atRiskThresholdPct === "number"
        ? body.atRiskThresholdPct
        : current.atRiskThresholdPct,
  };

  const existing = await db
    .select({ id: labSlaConfigTable.id })
    .from(labSlaConfigTable)
    .where(eq(labSlaConfigTable.labId, labId));

  if (existing.length > 0) {
    await db
      .update(labSlaConfigTable)
      .set({ config: merged, updatedAt: new Date() })
      .where(eq(labSlaConfigTable.labId, labId));
  } else {
    await db.insert(labSlaConfigTable).values({ labId, config: merged });
  }

  res.json(merged);
});

export default router;
