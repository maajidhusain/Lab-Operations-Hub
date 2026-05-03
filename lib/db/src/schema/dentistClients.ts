import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export type SlaClientOverridesJson = {
  overallTurnaroundDays?: number;
};

export const dentistClientsTable = pgTable("dentist_clients", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull(),
  practiceName: text("practice_name").notNull(),
  dentistName: text("dentist_name").notNull(),
  dentistUserId: integer("dentist_user_id"),
  email: text("email").notNull(),
  phone: text("phone"),
  paymentTerms: text("payment_terms").notNull().default("net30"),
  preferences: text("preferences"),
  acceptsDentistCad: boolean("accepts_dentist_cad").notNull().default(false),
  pmsExternalId: text("pms_external_id"),
  avatarUrl: text("avatar_url"),
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  country: text("country"),
  slaOverrides: jsonb("sla_overrides").$type<SlaClientOverridesJson | null>(),
  isActive: boolean("is_active").notNull().default(true),
  deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DentistClient = typeof dentistClientsTable.$inferSelect;
