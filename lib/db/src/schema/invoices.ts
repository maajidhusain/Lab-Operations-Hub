import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export type InvoiceLineItem = {
  caseId: number;
  caseNumber: string;
  description: string;
  amount: number;
};

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  dentistClientId: integer("dentist_client_id").notNull(),
  lineItems: jsonb("line_items").$type<InvoiceLineItem[]>().notNull().default([]),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("draft"), // draft | sent | paid | overdue
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  externalRef: text("external_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Invoice = typeof invoicesTable.$inferSelect;
