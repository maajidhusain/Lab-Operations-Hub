import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const caseOutcomesTable = pgTable("case_outcomes", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  outcome: text("outcome").notNull(),
  // seated_well | minor_adjustment | did_not_fit | not_yet_seated
  photoUrl: text("photo_url"),
  notes: text("notes"),
  reportedByUserId: integer("reported_by_user_id").notNull(),
  reportedAt: timestamp("reported_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CaseOutcome = typeof caseOutcomesTable.$inferSelect;
