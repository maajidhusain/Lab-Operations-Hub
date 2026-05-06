import { Router, type IRouter } from "express";

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// All demo data is 100% hardcoded — no database queries whatsoever.
// Dates are computed relative to "now" so the demo always looks current.
// ---------------------------------------------------------------------------

router.get("/public/demo-dashboard", (_req, res): void => {
  const now = new Date();

  // Helpers to produce ISO strings offset from today
  const daysAgo = (d: number) =>
    new Date(now.getTime() - d * 86_400_000).toISOString();
  const daysFromNow = (d: number) =>
    new Date(now.getTime() + d * 86_400_000).toISOString();
  const hoursAgo = (h: number) =>
    new Date(now.getTime() - h * 3_600_000).toISOString();

  // --- SLA alert cases (overdue first, then at-risk) ----------------------
  const slaAlertCases = [
    {
      id: 1001, caseNumber: "PDL-2026-1035", patientInitials: "R.U.",
      dentistName: "Dr. Chinwe Okafor", practiceName: "Okafor Dental Studio",
      productName: "Porcelain Veneer", stage: "qa",
      dueDate: daysAgo(5), assignedTechnicianName: "Marcus T.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: "Due date was 5 day(s) ago",
      slaDueAt: daysAgo(5), slaOverdueByDays: 5,
      slaCurrentStageDays: 8, slaStageTargetDays: 2, toothNumbers: [13, 14],
    },
    {
      id: 1002, caseNumber: "PDL-2026-1036", patientInitials: "Z.W.",
      dentistName: "Dr. Anjali Patel", practiceName: "Patel Smiles",
      productName: "Zirconia Crown", stage: "in_production",
      dueDate: daysAgo(4), assignedTechnicianName: "Sarah C.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: "Due date was 4 day(s) ago",
      slaDueAt: daysAgo(4), slaOverdueByDays: 4,
      slaCurrentStageDays: 6, slaStageTargetDays: 3, toothNumbers: [19],
    },
    {
      id: 1003, caseNumber: "PDL-2026-1043", patientInitials: "T.H.",
      dentistName: "Dr. Marcus Reynolds", practiceName: "Reynolds Family Dentistry",
      productName: "e.max Crown", stage: "qa",
      dueDate: daysAgo(2), assignedTechnicianName: "Marcus T.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "digital_scan", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: "Due date was 2 day(s) ago",
      slaDueAt: daysAgo(2), slaOverdueByDays: 2,
      slaCurrentStageDays: 4, slaStageTargetDays: 2, toothNumbers: [3],
    },
    {
      id: 1004, caseNumber: "PDL-2026-1040", patientInitials: "M.K.",
      dentistName: "Dr. Rafael Santos", practiceName: "Mission Bay Dental Group",
      productName: "Zirconia 3-Unit Bridge", stage: "qa",
      dueDate: daysAgo(2), assignedTechnicianName: null,
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: "Due date was 2 day(s) ago",
      slaDueAt: daysAgo(2), slaOverdueByDays: 2,
      slaCurrentStageDays: 5, slaStageTargetDays: 3, toothNumbers: [18, 19, 20],
    },
    {
      id: 1005, caseNumber: "PDL-2026-1045", patientInitials: "L.B.",
      dentistName: "Dr. Chinwe Okafor", practiceName: "Okafor Dental Studio",
      productName: "Implant Crown (Screw-Retained)", stage: "qa",
      dueDate: daysAgo(1), assignedTechnicianName: "Sarah C.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: "Due date was 1 day(s) ago",
      slaDueAt: daysAgo(1), slaOverdueByDays: 1,
      slaCurrentStageDays: 3, slaStageTargetDays: 2, toothNumbers: [30],
    },
    {
      id: 1006, caseNumber: "PDL-2026-1050", patientInitials: "A.N.",
      dentistName: "Dr. Hannah Blum", practiceName: "Berkeley Hills Dental",
      productName: "Night Guard", stage: "received",
      dueDate: daysFromNow(1), assignedTechnicianName: null,
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_pickup", pickupWindow: null, shippingNote: null,
      slaStatus: "at_risk", slaReason: "In received for 3 day(s); target 2",
      slaDueAt: daysFromNow(1), slaOverdueByDays: null,
      slaCurrentStageDays: 3, slaStageTargetDays: 2, toothNumbers: [],
    },
    {
      id: 1007, caseNumber: "PDL-2026-1049", patientInitials: "J.E.",
      dentistName: "Dr. Rafael Santos", practiceName: "Mission Bay Dental Group",
      productName: "Implant Crown (Screw-Retained)", stage: "in_production",
      dueDate: daysFromNow(2), assignedTechnicianName: "Marcus T.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "digital_scan", pickupWindow: null, shippingNote: null,
      slaStatus: "at_risk", slaReason: "In in_production for 6 day(s); target 4",
      slaDueAt: daysFromNow(2), slaOverdueByDays: null,
      slaCurrentStageDays: 6, slaStageTargetDays: 4, toothNumbers: [14],
    },
    {
      id: 1008, caseNumber: "PDL-2026-1052", patientInitials: "P.O.",
      dentistName: "Dr. Marcus Reynolds", practiceName: "Reynolds Family Dentistry",
      productName: "Zirconia Crown", stage: "received",
      dueDate: daysFromNow(3), assignedTechnicianName: null,
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "at_risk", slaReason: "In received for 3 day(s); target 2",
      slaDueAt: daysFromNow(3), slaOverdueByDays: null,
      slaCurrentStageDays: 3, slaStageTargetDays: 2, toothNumbers: [30],
    },
    {
      id: 1009, caseNumber: "PDL-2026-1054", patientInitials: "H.W.",
      dentistName: "Dr. Hannah Blum", practiceName: "Berkeley Hills Dental",
      productName: "e.max Crown", stage: "in_production",
      dueDate: daysFromNow(4), assignedTechnicianName: "Sarah C.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "digital_scan", pickupWindow: null, shippingNote: null,
      slaStatus: "at_risk", slaReason: "In in_production for 4 day(s); target 3",
      slaDueAt: daysFromNow(4), slaOverdueByDays: null,
      slaCurrentStageDays: 4, slaStageTargetDays: 3, toothNumbers: [8],
    },
    {
      id: 1010, caseNumber: "PDL-2026-1056", patientInitials: "C.R.",
      dentistName: "Dr. Marcus Reynolds", practiceName: "Reynolds Family Dentistry",
      productName: "Zirconia Crown", stage: "received",
      dueDate: daysFromNow(5), assignedTechnicianName: null,
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "at_risk", slaReason: "In received for 3 day(s); target 2",
      slaDueAt: daysFromNow(5), slaOverdueByDays: null,
      slaCurrentStageDays: 3, slaStageTargetDays: 2, toothNumbers: [19],
    },
  ];

  const clarificationCases = [
    {
      id: 1020, caseNumber: "PDL-2026-1038", patientInitials: "D.F.",
      dentistName: "Dr. James Kim", practiceName: "Kim Family Dental",
      productName: "PFM Crown", stage: "awaiting_clarification",
      dueDate: daysFromNow(3), assignedTechnicianName: null,
      isRemake: false, hasPendingClarification: true,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "at_risk", slaReason: null,
      slaDueAt: null, slaOverdueByDays: null,
      slaCurrentStageDays: 2, slaStageTargetDays: 1, toothNumbers: [29],
    },
    {
      id: 1021, caseNumber: "PDL-2026-1042", patientInitials: "S.V.",
      dentistName: "Dr. Lena Schmidt", practiceName: "Schmidt Pediatric",
      productName: "Zirconia Crown", stage: "awaiting_clarification",
      dueDate: daysFromNow(5), assignedTechnicianName: null,
      isRemake: false, hasPendingClarification: true,
      intakeMethod: "physical_pickup", pickupWindow: null, shippingNote: null,
      slaStatus: null, slaReason: null,
      slaDueAt: null, slaOverdueByDays: null,
      slaCurrentStageDays: 1, slaStageTargetDays: 1, toothNumbers: [4],
    },
  ];

  const dueSoon = [
    {
      id: 1030, caseNumber: "PDL-2026-1015", patientInitials: "T.H.",
      dentistName: "Dr. Anjali Patel", practiceName: "Patel Smiles",
      productName: "Zirconia 3-Unit Bridge", stage: "shipped",
      dueDate: daysAgo(1), assignedTechnicianName: "Marcus T.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: null,
      slaDueAt: daysAgo(1), slaOverdueByDays: 1,
      slaCurrentStageDays: null, slaStageTargetDays: null, toothNumbers: [3, 4, 5],
    },
    {
      id: 1031, caseNumber: "PDL-2026-1037", patientInitials: "Z.W.",
      dentistName: "Dr. Rafael Santos", practiceName: "Mission Bay Dental Group",
      productName: "e.max Crown", stage: "shipped",
      dueDate: daysFromNow(0), assignedTechnicianName: "Sarah C.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "physical_ship", pickupWindow: null, shippingNote: null,
      slaStatus: "on_track", slaReason: null,
      slaDueAt: daysFromNow(0), slaOverdueByDays: null,
      slaCurrentStageDays: null, slaStageTargetDays: null, toothNumbers: [14],
    },
    {
      id: 1032, caseNumber: "PDL-2026-1043", patientInitials: "T.H.",
      dentistName: "Dr. Marcus Reynolds", practiceName: "Reynolds Family Dentistry",
      productName: "e.max Crown", stage: "qa",
      dueDate: daysAgo(2), assignedTechnicianName: "Marcus T.",
      isRemake: false, hasPendingClarification: false,
      intakeMethod: "digital_scan", pickupWindow: null, shippingNote: null,
      slaStatus: "overdue", slaReason: null,
      slaDueAt: daysAgo(2), slaOverdueByDays: 2,
      slaCurrentStageDays: null, slaStageTargetDays: null, toothNumbers: [3],
    },
  ];

  const recentActivity = [
    { id: 2001, fromStage: "received", toStage: "in_production", byUserName: "Dr. Chinwe Okafor", at: hoursAgo(0.3), notes: "case received" },
    { id: 2002, fromStage: null, toStage: "received", byUserName: "Dr. Marcus Reynolds", at: hoursAgo(0.5), notes: "Submitted via dentist portal" },
    { id: 2003, fromStage: "in_production", toStage: "qa", byUserName: "Sarah Chen", at: hoursAgo(1.2), notes: null },
    { id: 2004, fromStage: "awaiting_clarification", toStage: "in_production", byUserName: "Sarah Chen", at: hoursAgo(2.1), notes: null },
    { id: 2005, fromStage: null, toStage: "received", byUserName: "Dr. Anjali Patel", at: hoursAgo(3.4), notes: "Submitted via dentist portal" },
    { id: 2006, fromStage: "received", toStage: "awaiting_clarification", byUserName: "Sarah Chen", at: hoursAgo(5.0), notes: "Shade not specified on Rx" },
    { id: 2007, fromStage: "qa", toStage: "shipped", byUserName: "Marcus T.", at: hoursAgo(6.5), notes: null },
    { id: 2008, fromStage: "in_production", toStage: "qa", byUserName: "Marcus T.", at: hoursAgo(8.0), notes: null },
    { id: 2009, fromStage: null, toStage: "received", byUserName: "Dr. Hannah Blum", at: hoursAgo(10.2), notes: "Submitted via dentist portal" },
    { id: 2010, fromStage: "received", toStage: "in_production", byUserName: "Sarah Chen", at: hoursAgo(12.0), notes: null },
    { id: 2011, fromStage: "in_production", toStage: "qa", byUserName: "Marcus T.", at: hoursAgo(18.5), notes: null },
    { id: 2012, fromStage: "qa", toStage: "shipped", byUserName: "Sarah Chen", at: hoursAgo(24.0), notes: null },
  ];

  const flaggedPractices = [
    {
      dentistClientId: 98, practiceName: "Patel Smiles",
      dentistName: "Dr. Anjali Patel",
      practiceRate: 0.222, labRate: 0.054,
      remakeCount: 2, totalCases: 9,
    },
  ];

  res.json({
    labName: "Precision Dental Lab",
    labLogoUrl: null,
    totalOpenCases: 24,
    clarificationsPending: 2,
    dueToday: 2,
    overdue: 8,
    slaAtRisk: slaAlertCases.filter((c) => c.slaStatus === "at_risk").length,
    slaOverdue: slaAlertCases.filter((c) => c.slaStatus === "overdue").length,
    firstPassFitRate: 0.91,
    remakeRate: 0.054,
    revenueThisMonth: 18420,
    outstandingAr: 4230,
    stageCounts: [
      { stage: "received", count: 7 },
      { stage: "awaiting_clarification", count: 2 },
      { stage: "in_production", count: 9 },
      { stage: "qa", count: 4 },
      { stage: "shipped", count: 2 },
    ],
    clarificationCases,
    dueSoon,
    slaAlertCases,
    recentActivity,
    flaggedPractices,
  });
});

export default router;
