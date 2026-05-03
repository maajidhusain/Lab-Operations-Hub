import { pgTable, serial, integer, jsonb, timestamp } from "drizzle-orm/pg-core";

export type SlaStageTargets = {
  received: number;
  awaiting_clarification: number;
  in_production: number;
  qa: number;
};

export type SlaOverallByCategory = {
  Crown: number;
  Bridge: number;
  Veneer: number;
  Implant: number;
  Appliance: number;
  [key: string]: number;
};

export type SlaConfigJson = {
  stageTargetDays: SlaStageTargets;
  overallTurnaroundByCategory: SlaOverallByCategory;
  atRiskThresholdPct: number;
};

export const DEFAULT_SLA_CONFIG: SlaConfigJson = {
  stageTargetDays: {
    received: 1,
    awaiting_clarification: 2,
    in_production: 4,
    qa: 1,
  },
  overallTurnaroundByCategory: {
    Crown: 7,
    Bridge: 10,
    Veneer: 9,
    Implant: 12,
    Appliance: 5,
  },
  atRiskThresholdPct: 25,
};

export const labSlaConfigTable = pgTable("lab_sla_config", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull().unique(),
  config: jsonb("config").notNull().$type<SlaConfigJson>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type LabSlaConfig = typeof labSlaConfigTable.$inferSelect;
