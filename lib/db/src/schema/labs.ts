import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const labsTable = pgTable("labs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  shippingCarrier: text("shipping_carrier"), // FedEx | UPS | USPS
  shippingAccountNumber: text("shipping_account_number"),
  returnAddressLine1: text("return_address_line1"),
  returnAddressLine2: text("return_address_line2"),
  returnCity: text("return_city"),
  returnState: text("return_state"),
  returnZip: text("return_zip"),
  returnCountry: text("return_country"),
  returnContactPhone: text("return_contact_phone"),
  stripeCustomerId: text("stripe_customer_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Lab = typeof labsTable.$inferSelect;
