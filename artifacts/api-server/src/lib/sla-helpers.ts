import {
  DEFAULT_SLA_CONFIG,
  type SlaConfigJson,
  type SlaClientOverridesJson,
} from "@workspace/db";

export type SlaStatus = "on_track" | "at_risk" | "overdue";

export type SlaResult = {
  status: SlaStatus;
  reason: string;
  dueAt: string;
  overdueByDays?: number;
  currentStageDays?: number;
  stageTargetDays?: number;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / MS_PER_DAY;
}

export function computeSlaStatus(opts: {
  stage: string;
  dueDate: Date;
  submittedAt: Date;
  stageEnteredAt: Date;
  productCategory: string;
  config?: SlaConfigJson | null;
  clientOverrides?: SlaClientOverridesJson | null;
}): SlaResult {
  const { stage, dueDate, submittedAt, stageEnteredAt, productCategory, config, clientOverrides } = opts;
  const cfg = config ?? DEFAULT_SLA_CONFIG;
  const now = new Date();

  const dueAt = dueDate.toISOString();

  const OPEN_STAGES = ["received", "awaiting_clarification", "in_production", "qa"];
  if (!OPEN_STAGES.includes(stage)) {
    return { status: "on_track", reason: "Case is complete", dueAt };
  }

  const daysUntilDue = daysBetween(now, dueDate);

  if (daysUntilDue < 0) {
    return {
      status: "overdue",
      reason: `Due date was ${Math.abs(Math.round(daysUntilDue))} day(s) ago`,
      dueAt,
      overdueByDays: Math.round(Math.abs(daysUntilDue)),
    };
  }

  const stageTarget = cfg.stageTargetDays[stage as keyof typeof cfg.stageTargetDays];
  const currentStageDays = daysBetween(stageEnteredAt, now);

  if (stageTarget !== undefined && currentStageDays > stageTarget) {
    return {
      status: "at_risk",
      reason: `In ${stage.replace("_", " ")} for ${Math.round(currentStageDays)} day(s); stage target is ${stageTarget} day(s)`,
      dueAt,
      currentStageDays: Math.round(currentStageDays),
      stageTargetDays: stageTarget,
    };
  }

  const overallDays =
    (clientOverrides?.overallTurnaroundDays != null && clientOverrides.overallTurnaroundDays > 0
      ? clientOverrides.overallTurnaroundDays
      : undefined) ??
    cfg.overallTurnaroundByCategory[productCategory] ??
    cfg.overallTurnaroundByCategory["Crown"] ??
    7;
  const pctRemaining = daysUntilDue / overallDays;

  if (pctRemaining <= cfg.atRiskThresholdPct / 100) {
    return {
      status: "at_risk",
      reason: `Only ${Math.round(daysUntilDue)} day(s) left (${Math.round(pctRemaining * 100)}% of turnaround)`,
      dueAt,
      currentStageDays: Math.round(currentStageDays),
      stageTargetDays: stageTarget,
    };
  }

  return {
    status: "on_track",
    reason: `On schedule — due in ${Math.round(daysUntilDue)} day(s)`,
    dueAt,
    currentStageDays: Math.round(currentStageDays),
    stageTargetDays: stageTarget,
  };
}
