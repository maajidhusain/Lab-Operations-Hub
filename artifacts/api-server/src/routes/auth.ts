import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable, labsTable, auditLogTable } from "@workspace/db";
import { LoginBody, SignupLabBody } from "@workspace/api-zod";
import { loadUser } from "../lib/auth";
import { seedStarterDataForLab } from "../lib/lab-starter-seed";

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

router.post("/auth/signup", async (req, res): Promise<void> => {
  // Trim string inputs before validation so the min-length checks reject
  // whitespace-only fields (e.g. "  ") rather than letting them through.
  const raw = (req.body ?? {}) as Record<string, unknown>;
  const trimStr = (v: unknown) => (typeof v === "string" ? v.trim() : v);
  const candidate = {
    ...raw,
    labName: trimStr(raw.labName),
    ownerName: trimStr(raw.ownerName),
    ownerEmail: trimStr(raw.ownerEmail),
    phone:
      typeof raw.phone === "string" ? raw.phone.trim() || null : raw.phone,
  };
  const parsed = SignupLabBody.safeParse(candidate);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { labName, labSize, ownerName, ownerEmail, password } = parsed.data;
  const phone = parsed.data.phone ?? null;
  const email = ownerEmail.toLowerCase();

  // Reject already-used emails up front so the form can show a clear inline error.
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email));
  if (existing) {
    res
      .status(409)
      .json({ error: "An account with that email already exists." });
    return;
  }

  try {
    // Wrap lab + owner + starter-seed in one transaction so a partial failure
    // never leaves an orphaned lab or a "taken" email with no usable account.
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.transaction(async (tx) => {
      const [lab] = await tx
        .insert(labsTable)
        .values({ name: labName, logoUrl: null })
        .returning();

      const [owner] = await tx
        .insert(usersTable)
        .values({
          labId: lab.id,
          email,
          passwordHash,
          name: ownerName,
          role: "lab_admin",
          specialties: [],
        })
        .returning();

      // Persist the onboarding metadata (lab size, optional phone) via the
      // audit log rather than misusing user.specialties for contact info.
      const phonePart = phone ? `, phone=${phone}` : "";
      await tx.insert(auditLogTable).values({
        labId: lab.id,
        actorUserId: owner.id,
        entityType: "lab",
        entityId: lab.id,
        action: `signup: size=${labSize}${phonePart}`,
      });

      await seedStarterDataForLab(lab.id, owner.id, lab.name, tx);
      return { lab, owner };
    });

    req.session.userId = result.owner.id;
    res.status(201).json({
      id: result.owner.id,
      email: result.owner.email,
      name: result.owner.name,
      role: result.owner.role,
      avatarUrl: result.owner.avatarUrl,
      dentistClientId: result.owner.dentistClientId,
      labName: result.lab.name,
    });
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "23505") {
      res
        .status(409)
        .json({ error: "An account with that email already exists." });
      return;
    }
    // Don't leak internal error details on a public endpoint.
    console.error("[auth/signup] failed:", err);
    res
      .status(500)
      .json({ error: "Could not create your account. Please try again." });
  }
});

router.post("/auth/demo-preview", async (req, res): Promise<void> => {
  const user = await loadUser(req);
  if (user) {
    res.status(204).end();
    return;
  }
  const [demoUser] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, "admin@precisionlab.com"));
  if (!demoUser) {
    res.status(503).json({ error: "Demo account not seeded" });
    return;
  }
  req.session.userId = demoUser.id;
  req.session.save((err) => {
    if (err) {
      res.status(500).json({ error: "Session save failed" });
      return;
    }
    res.status(204).end();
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
