import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import {
  db,
  usersTable,
  labsTable,
  type User,
  type Lab,
} from "@workspace/db";

export type AuthedUser = User & { labName: string };

export async function loadUser(req: Request): Promise<AuthedUser | null> {
  const userId = req.session?.userId;
  if (!userId) return null;
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));
  if (!user) return null;
  const [lab] = await db
    .select()
    .from(labsTable)
    .where(eq(labsTable.id, user.labId));
  return { ...user, labName: lab?.name ?? "Lab" };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await loadUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  req.authedUser = user;
  next();
}

export async function requireLabStaff(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await loadUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (user.role !== "lab_admin" && user.role !== "technician") {
    res.status(403).json({ error: "Lab staff only" });
    return;
  }
  req.authedUser = user;
  next();
}

export async function requireLabAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await loadUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (user.role !== "lab_admin") {
    res.status(403).json({ error: "Lab admin required" });
    return;
  }
  req.authedUser = user;
  next();
}

export async function requireDentist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await loadUser(req);
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (user.role !== "dentist" || user.dentistClientId == null) {
    res.status(403).json({ error: "Dentist account required" });
    return;
  }
  req.authedUser = user;
  next();
}

export function publicLab(lab: Lab) {
  return { id: lab.id, name: lab.name, logoUrl: lab.logoUrl };
}
