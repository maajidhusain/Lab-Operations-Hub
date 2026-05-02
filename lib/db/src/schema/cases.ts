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
  stage: text("stage").notNull().default("received"),
  // awaiting_clarification | received | in_production | qa | shipped | invoiced | remake | cancelled
  assignedTechnicianId: integer("assigned_technician_id"),
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  shippedAt: timestamp("shipped_at", { withTimezone: true }),
  isRemake: boolean("is_remake").notNull().default(false),
  parentCaseId: integer("parent_case_id"),
  remakeReasonCode: text("remake_reason_code"),
  remakeReasonNote: text("remake_reason_note"),
  priority: text("priority").notNull().default("standard"), // standard | rush | rescue
  scannerCaseId: text("scanner_case_id"),
  notes: text("notes"),
  intakeMethod: text("intake_method").notNull().default("digital_scan"),
  // digital_scan | physical_pickup | physical_ship
  pickupWindow: text("pickup_window"),
  shippingNote: text("shipping_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Case = typeof casesTable.$inferSelect;
