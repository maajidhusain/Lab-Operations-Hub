import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const labsTable = pgTable("labs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Lab = typeof labsTable.$inferSelect;
