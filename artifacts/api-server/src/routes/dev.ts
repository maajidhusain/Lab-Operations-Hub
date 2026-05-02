import { Router, type IRouter } from "express";
import { runSeed } from "../seed";

const router: IRouter = Router();

router.post("/dev/reseed", async (_req, res): Promise<void> => {
  try {
    const result = await runSeed();
    res.json({ ok: true, message: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, message });
  }
});

export default router;
