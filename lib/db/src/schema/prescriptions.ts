import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export type AppliedPreference = {
  preferenceId: number;
  category: string;
  rule: string;
  action: "prefilled" | "conflict";
  detail: string;
};

export const prescriptionsTable = pgTable("prescriptions", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  rawText: text("raw_text"),
  rawImageUrl: text("raw_image_url"),
  aiStatus: text("ai_status").notNull().default("pending"),
  // pending | extracted | needs_clarification | confirmed
  aiConfidence: numeric("ai_confidence", { precision: 4, scale: 3 }).notNull().default("0"),
  missingFields: jsonb("missing_fields").$type<string[]>().notNull().default([]),
  ambiguities: jsonb("ambiguities").$type<string[]>().notNull().default([]),
  appliedPreferences: jsonb("applied_preferences").$type<AppliedPreference[]>().notNull().default([]),
  clarificationDraft: text("clarification_draft"),
  clarificationSentAt: timestamp("clarification_sent_at", { withTimezone: true }),
  modelVersion: text("model_version").notNull().default("claude-sonnet-4-6"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Prescription = typeof prescriptionsTable.$inferSelect;
