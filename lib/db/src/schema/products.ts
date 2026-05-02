import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
} from "drizzle-orm/pg-core";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  material: text("material").notNull(),
  defaultTurnaroundDays: integer("default_turnaround_days").notNull().default(7),
  basePrice: numeric("base_price", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Product = typeof productsTable.$inferSelect;
