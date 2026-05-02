import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export type PreferenceAppliesTo = {
  restorationType?: string;
} | null;

export const dentistPreferencesTable = pgTable("dentist_preferences", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull(),
  dentistClientId: integer("dentist_client_id").notNull(),
  category: text("category").notNull(),
  rule: text("rule").notNull(),
  appliesTo: jsonb("applies_to").$type<PreferenceAppliesTo>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DentistPreference = typeof dentistPreferencesTable.$inferSelect;
