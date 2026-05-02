import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, productsTable, casesTable } from "@workspace/db";
import { CreateProductBody, UpdateProductBody } from "@workspace/api-zod";
import { requireAuth, requireLabStaff } from "../lib/auth";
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

router.post("/products", requireLabStaff, async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid request",
      details: parsed.error.flatten(),
    });
    return;
  }
  const name = parsed.data.name.trim();
  const category = parsed.data.category.trim();
  const material = parsed.data.material.trim();
  if (!name || !category || !material) {
    res.status(400).json({
      error: "Name, category, and material cannot be empty.",
    });
    return;
  }
  const labId = req.authedUser!.labId;
  const [created] = await db
    .insert(productsTable)
    .values({
      labId,
      name,
      category,
      material,
      defaultTurnaroundDays: parsed.data.defaultTurnaroundDays,
      basePrice: parsed.data.basePrice.toString(),
    })
    .returning();
  res.status(201).json(productOut(created));
});

router.patch(
  "/products/:id",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = Number(rawId);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = UpdateProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request",
        details: parsed.error.flatten(),
      });
      return;
    }
    const labId = req.authedUser!.labId;
    const [existing] = await db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.id, id), eq(productsTable.labId, labId)));
    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const updates: Partial<typeof productsTable.$inferInsert> = {};
    if (parsed.data.name !== undefined) {
      const v = parsed.data.name.trim();
      if (!v) {
        res.status(400).json({ error: "Name cannot be empty." });
        return;
      }
      updates.name = v;
    }
    if (parsed.data.category !== undefined) {
      const v = parsed.data.category.trim();
      if (!v) {
        res.status(400).json({ error: "Category cannot be empty." });
        return;
      }
      updates.category = v;
    }
    if (parsed.data.material !== undefined) {
      const v = parsed.data.material.trim();
      if (!v) {
        res.status(400).json({ error: "Material cannot be empty." });
        return;
      }
      updates.material = v;
    }
    if (parsed.data.defaultTurnaroundDays !== undefined)
      updates.defaultTurnaroundDays = parsed.data.defaultTurnaroundDays;
    if (parsed.data.basePrice !== undefined)
      updates.basePrice = parsed.data.basePrice.toString();
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "Provide at least one field to update." });
      return;
    }
    const [updated] = await db
      .update(productsTable)
      .set(updates)
      .where(and(eq(productsTable.id, id), eq(productsTable.labId, labId)))
      .returning();
    res.json(productOut(updated));
  },
);

router.delete(
  "/products/:id",
  requireLabStaff,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = Number(rawId);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const labId = req.authedUser!.labId;
    const [existing] = await db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.id, id), eq(productsTable.labId, labId)));
    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    const [usage] = await db
      .select({ id: casesTable.id })
      .from(casesTable)
      .where(eq(casesTable.productId, id))
      .limit(1);
    if (usage) {
      res.status(409).json({
        error:
          "This product is used by one or more cases and cannot be deleted.",
      });
      return;
    }
    await db
      .delete(productsTable)
      .where(and(eq(productsTable.id, id), eq(productsTable.labId, labId)));
    res.status(204).end();
  },
);

export default router;
