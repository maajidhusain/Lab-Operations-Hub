import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";

export const toothRecordsTable = pgTable("tooth_records", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  toothNumberFdi: integer("tooth_number_fdi").notNull(),
  restorationType: text("restoration_type").notNull(),
  shadeSystem: text("shade_system").notNull().default("Vita Classical"),
  shadeCode: text("shade_code").notNull(),
  marginDesign: text("margin_design"),
});

export type ToothRecord = typeof toothRecordsTable.$inferSelect;
