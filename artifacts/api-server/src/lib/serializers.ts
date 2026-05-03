import type {
  Case,
  CaseFile,
  CaseMessage,
  CaseOutcome,
  DentistClient,
  Invoice,
  Lab,
  Prescription,
  Product,
  StageEvent,
  ToothRecord,
  User,
} from "@workspace/db";

export function userOut(u: User) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    specialties: u.specialties ?? [],
    avatarUrl: u.avatarUrl,
  };
}

export function dentistOut(d: DentistClient) {
  return {
    id: d.id,
    practiceName: d.practiceName,
    dentistName: d.dentistName,
    email: d.email,
    phone: d.phone,
    paymentTerms: d.paymentTerms,
    preferences: d.preferences,
    acceptsDentistCad: d.acceptsDentistCad,
    pmsExternalId: d.pmsExternalId,
    avatarUrl: d.avatarUrl,
    addressLine1: d.addressLine1 ?? null,
    addressLine2: d.addressLine2 ?? null,
    city: d.city ?? null,
    state: d.state ?? null,
    zip: d.zip ?? null,
    country: d.country ?? null,
    slaOverrides: d.slaOverrides ?? null,
    isActive: d.isActive,
    deactivatedAt: d.deactivatedAt?.toISOString() ?? null,
  };
}

export function labSettingsOut(l: Lab) {
  return {
    labName: l.name,
    shippingCarrier: (l.shippingCarrier ?? null) as
      | "FedEx"
      | "UPS"
      | "USPS"
      | null,
    shippingAccountNumber: l.shippingAccountNumber ?? null,
    returnAddressLine1: l.returnAddressLine1 ?? null,
    returnAddressLine2: l.returnAddressLine2 ?? null,
    returnCity: l.returnCity ?? null,
    returnState: l.returnState ?? null,
    returnZip: l.returnZip ?? null,
    returnCountry: l.returnCountry ?? null,
    returnContactPhone: l.returnContactPhone ?? null,
  };
}

export function productOut(p: Product) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    material: p.material,
    defaultTurnaroundDays: p.defaultTurnaroundDays,
    basePrice: Number(p.basePrice),
  };
}

export function toothOut(t: ToothRecord) {
  return {
    id: t.id,
    toothNumberFdi: t.toothNumberFdi,
    restorationType: t.restorationType,
    shadeSystem: t.shadeSystem,
    shadeCode: t.shadeCode,
    marginDesign: t.marginDesign,
  };
}

export function fileOut(f: CaseFile) {
  return {
    id: f.id,
    fileType: f.fileType,
    filename: f.filename,
    url: f.url,
    uploadedAt: f.uploadedAt.toISOString(),
    source: f.source,
  };
}

export function stageEventOut(s: StageEvent, byUserName: string) {
  return {
    id: s.id,
    fromStage: s.fromStage,
    toStage: s.toStage,
    byUserName,
    at: s.at.toISOString(),
    notes: s.notes,
  };
}

export function outcomeOut(o: CaseOutcome, reportedByName: string) {
  return {
    id: o.id,
    caseId: o.caseId,
    outcome: o.outcome as
      | "seated_well"
      | "minor_adjustment"
      | "did_not_fit"
      | "not_yet_seated",
    photoUrl: o.photoUrl,
    notes: o.notes,
    reportedAt: o.reportedAt.toISOString(),
    reportedByName,
  };
}

export function rxOut(p: Prescription) {
  return {
    id: p.id,
    rawText: p.rawText,
    rawImageUrl: p.rawImageUrl,
    aiStatus: p.aiStatus,
    aiConfidence: Number(p.aiConfidence),
    missingFields: p.missingFields ?? [],
    ambiguities: p.ambiguities ?? [],
    appliedPreferences: p.appliedPreferences ?? [],
    clarificationDraft: p.clarificationDraft,
    clarificationSentAt: p.clarificationSentAt?.toISOString() ?? null,
    modelVersion: p.modelVersion,
  };
}

export function caseMessageOut(m: CaseMessage, senderName: string) {
  return {
    id: m.id,
    caseId: m.caseId,
    senderName,
    senderRole: m.senderRole,
    body: m.body,
    isClarificationRequest: m.isClarificationRequest,
    at: m.at.toISOString(),
  };
}

export function caseOut(c: Case) {
  return {
    id: c.id,
    caseNumber: c.caseNumber,
    dentistClientId: c.dentistClientId,
    productId: c.productId,
    patientInitials: c.patientInitials,
    stage: c.stage,
    assignedTechnicianId: c.assignedTechnicianId,
    dueDate: c.dueDate.toISOString(),
    submittedAt: c.submittedAt.toISOString(),
    isRemake: c.isRemake,
    parentCaseId: c.parentCaseId,
    remakeReasonCode: c.remakeReasonCode ?? null,
    remakeReasonNote: c.remakeReasonNote ?? null,
    priority: c.priority,
    notes: c.notes,
    intakeMethod: (c.intakeMethod ?? "digital_scan") as
      | "digital_scan"
      | "physical_pickup"
      | "physical_ship",
    pickupWindow: c.pickupWindow ?? null,
    shippingNote: c.shippingNote ?? null,
  };
}

export function invoiceOut(i: Invoice) {
  return {
    id: i.id,
    invoiceNumber: i.invoiceNumber,
    total: Number(i.total),
    status: i.status as "draft" | "sent" | "paid" | "overdue",
    dueDate: i.dueDate.toISOString(),
    sentAt: i.sentAt?.toISOString() ?? null,
    paidAt: i.paidAt?.toISOString() ?? null,
    createdAt: i.createdAt.toISOString(),
  };
}
