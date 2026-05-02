import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const stageEventsTable = pgTable("stage_events", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  fromStage: text("from_stage"),
  toStage: text("to_stage").notNull(),
  byUserId: integer("by_user_id").notNull(),
  notes: text("notes"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export type StageEvent = typeof stageEventsTable.$inferSelect;
