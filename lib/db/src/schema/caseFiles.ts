import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const caseFilesTable = pgTable("case_files", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  fileType: text("file_type").notNull(),
  // rx_photo | scan | photo | document | fit_verification_photo | dentist_cad
  filename: text("filename").notNull(),
  url: text("url").notNull(),
  source: text("source").notNull().default("manual"),
  // manual | itero | 3shape | medit | email
  uploadedByUserId: integer("uploaded_by_user_id"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CaseFile = typeof caseFilesTable.$inferSelect;
