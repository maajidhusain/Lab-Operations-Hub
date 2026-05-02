import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { ExtractRxBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { extractRx, type PreferenceInput } from "../lib/rx-extract";
import { db, dentistPreferencesTable, dentistClientsTable } from "@workspace/db";

const router: IRouter = Router();

/**
 * Load structured preferences for a dentist, with automatic in-place migration
 * of any legacy free-text `dentist_clients.preferences` that hasn't been
 * converted yet.  This ensures "AI applies preferences on every Rx" even before
 * the preferences page has been visited.
 */
async function loadPreferencesForExtraction(
  dentistClientId: number,
  labId: number,
): Promise<PreferenceInput[]> {
  const [dentist] = await db
    .select({ id: dentistClientsTable.id, preferences: dentistClientsTable.preferences })
    .from(dentistClientsTable)
    .where(and(eq(dentistClientsTable.id, dentistClientId), eq(dentistClientsTable.labId, labId)));

  if (!dentist) return [];

  const structured = await db
    .select()
    .from(dentistPreferencesTable)
    .where(and(
      eq(dentistPreferencesTable.dentistClientId, dentistClientId),
      eq(dentistPreferencesTable.labId, labId),
    ));

  // Lazy migration: if legacy free-text exists and no structured row already
  // carries that exact text, persist it as a "general note" row so the
  // extraction path sees the preference even after other structured rows exist.
  if (dentist.preferences) {
    const alreadyMigrated = structured.some(
      (p) =>
        p.category === "general note" &&
        p.rule === dentist.preferences,
    );
    if (!alreadyMigrated) {
      const [migrated] = await db
        .insert(dentistPreferencesTable)
        .values({
          labId,
          dentistClientId,
          category: "general note",
          rule: dentist.preferences,
          appliesTo: null,
        })
        .returning();
      structured.push(migrated);
    }
  }

  return structured.map((p) => ({
    id: p.id,
    category: p.category,
    rule: p.rule,
    appliesTo: p.appliesTo as { restorationType?: string } | null,
  }));
}

const router2: typeof router = Router();

router2.post("/rx/extract", requireAuth, async (req, res): Promise<void> => {
  const parsed = ExtractRxBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const user = req.authedUser!;
  const labId = user.labId;

  // Dentist users are always scoped to their own practice — body param is ignored
  // for dentists to prevent cross-practice preference leakage.
  // Lab staff (admin/technician) can specify any dentist in their lab via body param.
  const dentistClientId =
    user.role === "dentist"
      ? user.dentistClientId ?? null
      : (parsed.data.dentistClientId ?? null);

  const preferences =
    dentistClientId != null
      ? await loadPreferencesForExtraction(dentistClientId, labId)
      : [];

  const result = await extractRx({
    imageDataUrl: parsed.data.imageDataUrl ?? null,
    rawText: parsed.data.rawText ?? null,
    preferences,
  });
  res.json(result);
});

export default router2;
