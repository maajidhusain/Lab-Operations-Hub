import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, productsTable } from "@workspace/db";
import { requireAuth } from "../lib/auth";
import { productOut } from "../lib/serializers";

const router: IRouter = Router();

router.get("/products", requireAuth, async (req, res): Promise<void> => {
  const labId = req.authedUser!.labId;
  const rows = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.labId, labId));
  res.json(rows.map(productOut));
});

export default router;
