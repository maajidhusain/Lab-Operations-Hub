import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  date,
} from "drizzle-orm/pg-core";

export const casesTable = pgTable("cases", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull(),
  caseNumber: text("case_number").notNull().unique(),
  dentistClientId: integer("dentist_client_id").notNull(),
  productId: integer("product_id").notNull(),
  patientInitials: text("patient_initials").notNull(),
  patientDob: date("patient_dob"),
  stage: text("stage").notNull().default("new"),
  // new | awaiting_clarification | design_cad | in_production | qc | shipped | delivered | outcome_recorded | remake | cancelled
  assignedTechnicianId: integer("assigned_technician_id"),
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  shippedAt: timestamp("shipped_at", { withTimezone: true }),
  isRemake: boolean("is_remake").notNull().default(false),
  parentCaseId: integer("parent_case_id"),
  remakeReasonCode: text("remake_reason_code"),
  priority: text("priority").notNull().default("standard"), // standard | rush | rescue
  scannerCaseId: text("scanner_case_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Case = typeof casesTable.$inferSelect;
