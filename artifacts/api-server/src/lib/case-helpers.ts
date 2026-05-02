import { and, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  casesTable,
  dentistClientsTable,
  productsTable,
  usersTable,
  caseMessagesTable,
  toothRecordsTable,
  caseFilesTable,
  prescriptionsTable,
  stageEventsTable,
  caseOutcomesTable,
  type Case,
} from "@workspace/db";

export type CaseListItem = {
  id: number;
  caseNumber: string;
  patientInitials: string;
  dentistName: string;
  practiceName: string;
  productName: string;
  stage: string;
  dueDate: string;
  assignedTechnicianName: string | null;
  isRemake: boolean;
  hasPendingClarification: boolean;
  intakeMethod: "digital_scan" | "physical_pickup" | "physical_ship" | null;
  pickupWindow: string | null;
  shippingNote: string | null;
};

export async function buildListItems(
  cases: Case[],
  labId: number,
): Promise<CaseListItem[]> {
  if (!cases.length) return [];
  const dentistIds = [...new Set(cases.map((c) => c.dentistClientId))];
  const productIds = [...new Set(cases.map((c) => c.productId))];
  const techIds = [
    ...new Set(
      cases
        .map((c) => c.assignedTechnicianId)
        .filter((x): x is number => x != null),
    ),
  ];
  const caseIds = cases.map((c) => c.id);

  const [dentists, products, techs, pendingClarifs] = await Promise.all([
    dentistIds.length
      ? db
          .select()
          .from(dentistClientsTable)
          .where(inArray(dentistClientsTable.id, dentistIds))
      : Promise.resolve([]),
    productIds.length
      ? db
          .select()
          .from(productsTable)
          .where(inArray(productsTable.id, productIds))
      : Promise.resolve([]),
    techIds.length
      ? db.select().from(usersTable).where(inArray(usersTable.id, techIds))
      : Promise.resolve([]),
    caseIds.length
      ? db
          .select({
            caseId: caseMessagesTable.caseId,
          })
          .from(caseMessagesTable)
          .where(
            and(
              inArray(caseMessagesTable.caseId, caseIds),
              eq(caseMessagesTable.isClarificationRequest, true),
            ),
          )
      : Promise.resolve([]),
  ]);

  const dMap = new Map(dentists.map((d) => [d.id, d]));
  const pMap = new Map(products.map((p) => [p.id, p]));
  const tMap = new Map(techs.map((u) => [u.id, u]));
  const pendingSet = new Set(pendingClarifs.map((c) => c.caseId));

  return cases.map((c) => {
    const d = dMap.get(c.dentistClientId);
    const p = pMap.get(c.productId);
    const t = c.assignedTechnicianId ? tMap.get(c.assignedTechnicianId) : null;
    return {
      id: c.id,
      caseNumber: c.caseNumber,
      patientInitials: c.patientInitials,
      dentistName: d?.dentistName ?? "—",
      practiceName: d?.practiceName ?? "—",
      productName: p?.name ?? "—",
      stage: c.stage,
      dueDate: c.dueDate.toISOString(),
      assignedTechnicianName: t?.name ?? null,
      isRemake: c.isRemake,
      hasPendingClarification:
        pendingSet.has(c.id) || c.stage === "awaiting_clarification",
      intakeMethod:
        ((c.intakeMethod as
          | "digital_scan"
          | "physical_pickup"
          | "physical_ship"
          | null) ?? "digital_scan"),
      pickupWindow: c.pickupWindow ?? null,
      shippingNote: c.shippingNote ?? null,
    };
  });
}

export async function getCaseDetail(caseId: number, labId: number) {
  const [c] = await db
    .select()
    .from(casesTable)
    .where(and(eq(casesTable.id, caseId), eq(casesTable.labId, labId)));
  if (!c) return null;
  const [dentist] = await db
    .select()
    .from(dentistClientsTable)
    .where(eq(dentistClientsTable.id, c.dentistClientId));
  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, c.productId));
  const tech = c.assignedTechnicianId
    ? (
        await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.id, c.assignedTechnicianId))
      )[0]
    : null;
  const teeth = await db
    .select()
    .from(toothRecordsTable)
    .where(eq(toothRecordsTable.caseId, c.id));
  const files = await db
    .select()
    .from(caseFilesTable)
    .where(eq(caseFilesTable.caseId, c.id))
    .orderBy(desc(caseFilesTable.uploadedAt));
  const [rx] = await db
    .select()
    .from(prescriptionsTable)
    .where(eq(prescriptionsTable.caseId, c.id));
  const stageEvents = await db
    .select()
    .from(stageEventsTable)
    .where(eq(stageEventsTable.caseId, c.id))
    .orderBy(desc(stageEventsTable.at));
  const stageEventActorIds = [
    ...new Set(stageEvents.map((s) => s.byUserId)),
  ];
  const stageActors = stageEventActorIds.length
    ? await db
        .select()
        .from(usersTable)
        .where(inArray(usersTable.id, stageEventActorIds))
    : [];
  const stageActorMap = new Map(stageActors.map((u) => [u.id, u.name]));
  const [outcome] = await db
    .select()
    .from(caseOutcomesTable)
    .where(eq(caseOutcomesTable.caseId, c.id));
  const outcomeActor = outcome
    ? (
        await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.id, outcome.reportedByUserId))
      )[0]
    : null;

  return {
    case: c,
    dentist,
    product,
    technician: tech ?? null,
    teeth,
    files,
    prescription: rx ?? null,
    stageEvents,
    stageActorMap,
    outcome: outcome ?? null,
    outcomeActorName: outcomeActor?.name ?? null,
  };
}

export async function nextCaseNumber(labId: number): Promise<string> {
  const rows = await db
    .select({ caseNumber: casesTable.caseNumber })
    .from(casesTable)
    .where(eq(casesTable.labId, labId));
  const year = new Date().getFullYear();
  const max = rows
    .map((r) => {
      const segs = r.caseNumber.split("-");
      const last = segs[segs.length - 1] ?? "";
      return parseInt(last, 10);
    })
    .filter((n) => Number.isFinite(n))
    .reduce((a, b) => Math.max(a, b), 1000);
  return `PDL-${year}-${String(max + 1).padStart(4, "0")}`;
}
