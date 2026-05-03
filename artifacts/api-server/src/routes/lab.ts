import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, labsTable } from "@workspace/db";
import { UpdateLabSettingsBody } from "@workspace/api-zod";
import { requireLabStaff, requireLabAdmin } from "../lib/auth";
import { labSettingsOut } from "../lib/serializers";

const router: IRouter = Router();

router.get("/lab/settings", requireLabStaff, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const [lab] = await db.select().from(labsTable).where(eq(labsTable.id, labId));
  if (!lab) {
    res.status(404).json({ error: "Lab not found" });
    return;
  }
  res.json(labSettingsOut(lab));
});

router.patch("/lab/settings", requireLabAdmin, async (req, res): Promise<void> => {
  const parsed = UpdateLabSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const labId = req.authedUser!.labId;
  const update: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined) update[k] = v;
  }
  const [lab] = await db
    .update(labsTable)
    .set(update)
    .where(eq(labsTable.id, labId))
    .returning();
  if (!lab) {
    res.status(404).json({ error: "Lab not found" });
    return;
  }
  res.json(labSettingsOut(lab));
});

export default router;
