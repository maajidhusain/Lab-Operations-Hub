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
  labSlaConfigTable,
  DEFAULT_SLA_CONFIG,
  type Case,
  type SlaConfigJson,
} from "@workspace/db";
import { computeSlaStatus, type SlaResult } from "./sla-helpers";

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
  slaStatus: "on_track" | "at_risk" | "overdue" | null;
  slaReason: string | null;
  slaDueAt: string | null;
  slaOverdueByDays: number | null;
  slaCurrentStageDays: number | null;
  slaStageTargetDays: number | null;
  toothNumbers: number[];
};

export async function getLabSlaConfig(labId: number): Promise<SlaConfigJson> {
  const [row] = await db
    .select()
    .from(labSlaConfigTable)
    .where(eq(labSlaConfigTable.labId, labId));
  return row?.config ?? DEFAULT_SLA_CONFIG;
}

export async function buildListItems(
  cases: Case[],
  labId: number,
  slaConfig?: SlaConfigJson | null,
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

  const cfg = slaConfig !== undefined ? slaConfig : await getLabSlaConfig(labId);

  const [dentists, products, techs, pendingClarifs, stageEvents, allTeeth] =
    await Promise.all([
      dentistIds.length
        ? db
            .select()
            .from(dentistClientsTable)
            .where(and(inArray(dentistClientsTable.id, dentistIds), eq(dentistClientsTable.labId, labId)))
        : Promise.resolve([]),
      productIds.length
        ? db
            .select()
            .from(productsTable)
            .where(and(inArray(productsTable.id, productIds), eq(productsTable.labId, labId)))
        : Promise.resolve([]),
      techIds.length
        ? db.select().from(usersTable).where(and(inArray(usersTable.id, techIds), eq(usersTable.labId, labId)))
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
      caseIds.length
        ? db
            .select()
            .from(stageEventsTable)
            .where(inArray(stageEventsTable.caseId, caseIds))
        : Promise.resolve([]),
      caseIds.length
        ? db
            .select({
              caseId: toothRecordsTable.caseId,
              toothNumberFdi: toothRecordsTable.toothNumberFdi,
            })
            .from(toothRecordsTable)
            .where(inArray(toothRecordsTable.caseId, caseIds))
        : Promise.resolve([]),
    ]);

  const teethByCaseId = new Map<number, number[]>();
  for (const t of allTeeth) {
    const arr = teethByCaseId.get(t.caseId) ?? [];
    arr.push(t.toothNumberFdi);
    teethByCaseId.set(t.caseId, arr);
  }

  const dMap = new Map(dentists.map((d) => [d.id, d]));
  const pMap = new Map(products.map((p) => [p.id, p]));
  const tMap = new Map(techs.map((u) => [u.id, u]));
  const pendingSet = new Set(pendingClarifs.map((c) => c.caseId));

  const stageEventsByCaseId = new Map<number, typeof stageEvents>();
  for (const ev of stageEvents) {
    const arr = stageEventsByCaseId.get(ev.caseId) ?? [];
    arr.push(ev);
    stageEventsByCaseId.set(ev.caseId, arr);
  }

  const OPEN_STAGES = ["received", "awaiting_clarification", "in_production", "qa"];

  return cases.map((c) => {
    const d = dMap.get(c.dentistClientId);
    const p = pMap.get(c.productId);
    const t = c.assignedTechnicianId ? tMap.get(c.assignedTechnicianId) : null;

    let sla: SlaResult | null = null;
    if (cfg && OPEN_STAGES.includes(c.stage)) {
      const evs = stageEventsByCaseId.get(c.id) ?? [];
      const stageEntry = evs
        .filter((ev) => ev.toStage === c.stage)
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
        .pop();
      const stageEnteredAt = stageEntry ? new Date(stageEntry.at) : c.submittedAt;

      sla = computeSlaStatus({
        stage: c.stage,
        dueDate: c.dueDate,
        submittedAt: c.submittedAt,
        stageEnteredAt,
        productCategory: p?.category ?? "Crown",
        config: cfg,
        clientOverrides: d?.slaOverrides ?? null,
      });
    }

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
      slaStatus: sla?.status ?? null,
      slaReason: sla?.reason ?? null,
      slaDueAt: sla?.dueAt ?? null,
      slaOverdueByDays: sla?.overdueByDays ?? null,
      slaCurrentStageDays: sla?.currentStageDays ?? null,
      slaStageTargetDays: sla?.stageTargetDays ?? null,
      toothNumbers: (teethByCaseId.get(c.id) ?? []).slice().sort((a, b) => a - b),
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
    .where(and(eq(dentistClientsTable.id, c.dentistClientId), eq(dentistClientsTable.labId, labId)));
  if (!dentist) return null;
  const [product] = await db
    .select()
    .from(productsTable)
    .where(and(eq(productsTable.id, c.productId), eq(productsTable.labId, labId)));
  if (!product) return null;
  const tech = c.assignedTechnicianId
    ? (
        await db
          .select()
          .from(usersTable)
          .where(and(eq(usersTable.id, c.assignedTechnicianId), eq(usersTable.labId, labId)))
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

  const OPEN_STAGES = ["received", "awaiting_clarification", "in_production", "qa"];
  let sla: SlaResult | null = null;
  if (OPEN_STAGES.includes(c.stage)) {
    const [slaConfigRow] = await db
      .select()
      .from(labSlaConfigTable)
      .where(eq(labSlaConfigTable.labId, labId));
    const cfg = slaConfigRow?.config ?? DEFAULT_SLA_CONFIG;

    const stageEntry = [...stageEvents]
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
      .filter((ev) => ev.toStage === c.stage)
      .pop();
    const stageEnteredAt = stageEntry ? new Date(stageEntry.at) : c.submittedAt;

    sla = computeSlaStatus({
      stage: c.stage,
      dueDate: c.dueDate,
      submittedAt: c.submittedAt,
      stageEnteredAt,
      productCategory: product?.category ?? "Crown",
      config: cfg,
      clientOverrides: dentist?.slaOverrides ?? null,
    });
  }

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
    sla,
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
