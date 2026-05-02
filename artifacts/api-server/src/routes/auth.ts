import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable, labsTable } from "@workspace/db";
import { LoginBody } from "@workspace/api-zod";
import { loadUser } from "../lib/auth";

const router: IRouter = Router();

const DEMO_ACCOUNTS = [
  {
    email: "admin@precisionlab.com",
    password: "demo",
    name: "Sarah Chen",
    role: "lab_admin",
    label: "Lab Owner / Admin",
    description: "Precision Dental Lab — full lab admin view",
  },
  {
    email: "tech@precisionlab.com",
    password: "demo",
    name: "Mei Tanaka",
    role: "technician",
    label: "Senior Ceramist",
    description: "Technician with assigned cases in design + production",
  },
  {
    email: "reynolds@reynoldsdental.com",
    password: "demo",
    name: "Dr. Marcus Reynolds",
    role: "dentist",
    label: "Dentist (Portal)",
    description: "Reliable client — clean cases and high fit-rate",
  },
  {
    email: "anjali@patelsmiles.com",
    password: "demo",
    name: "Dr. Anjali Patel",
    role: "dentist",
    label: "Dentist (Portal)",
    description: "Higher remake rate — useful for the analytics view",
  },
];

router.get("/auth/demo-accounts", async (_req, res): Promise<void> => {
  res.json(DEMO_ACCOUNTS);
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { email, password } = parsed.data;
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));
  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  req.session.userId = user.id;
  const [lab] = await db
    .select()
    .from(labsTable)
    .where(eq(labsTable.id, user.labId));
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    dentistClientId: user.dentistClientId,
    labName: lab?.name ?? "Lab",
  });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  req.session.destroy(() => {
    res.clearCookie("labos.sid");
    res.status(204).end();
  });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const user = await loadUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    dentistClientId: user.dentistClientId,
    labName: user.labName,
  });
});

export default router;
