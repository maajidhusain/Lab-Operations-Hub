import { Router, type IRouter } from "express";
import { runSeed } from "../seed";
import { loadUser } from "../lib/auth";

const router: IRouter = Router();

router.post("/dev/reseed", async (req, res): Promise<void> => {
  const user = await loadUser(req);
  const isDev = process.env.NODE_ENV !== "production";
  const isLabAdmin = user?.role === "lab_admin";
  if (!isDev && !isLabAdmin) {
    res.status(403).json({ ok: false, message: "Forbidden" });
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
