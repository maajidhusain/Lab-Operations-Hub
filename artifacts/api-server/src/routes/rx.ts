import { Router, type IRouter } from "express";
import { ExtractRxBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { extractRx } from "../lib/rx-extract";

const router: IRouter = Router();

router.post("/rx/extract", requireAuth, async (req, res): Promise<void> => {
  const parsed = ExtractRxBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const result = await extractRx({
    imageDataUrl: parsed.data.imageDataUrl ?? null,
    rawText: parsed.data.rawText ?? null,
  });
  res.json(result);
});

export default router;
