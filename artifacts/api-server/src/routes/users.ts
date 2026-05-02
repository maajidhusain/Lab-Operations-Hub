import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { requireLabStaff } from "../lib/auth";
import { userOut } from "../lib/serializers";

const router: IRouter = Router();

router.get("/users", requireLabStaff, async (req, res): Promise<void> => {
  const role = typeof req.query.role === "string" ? req.query.role : null;
  const labId = req.authedUser!.labId;
  const where = role
    ? and(eq(usersTable.labId, labId), eq(usersTable.role, role))
    : eq(usersTable.labId, labId);
  const rows = await db.select().from(usersTable).where(where);
  res.json(rows.filter((u) => u.role !== "dentist").map(userOut));
});

export default router;
