import { Router, type IRouter } from "express";
import { runSeed } from "../seed";
import { loadUser } from "../lib/auth";

const router: IRouter = Router();

router.post("/dev/reseed", async (req, res): Promise<void> => {
  const env = process.env.NODE_ENV;
  if (env !== "development" && env !== "test") {
    res.status(404).json({ ok: false, message: "Not found" });
    return;
  }
  const user = await loadUser(req);
  if (!user || user.role !== "lab_admin") {
    res.status(403).json({ ok: false, message: "Forbidden — lab admin required" });
    return;
  }
  try {
    const result = await runSeed();
    res.json({ ok: true, message: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, message });
  }
});

export default router;
