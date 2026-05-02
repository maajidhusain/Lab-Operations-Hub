import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const caseMessagesTable = pgTable("case_messages", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  senderUserId: integer("sender_user_id").notNull(),
  senderRole: text("sender_role").notNull(),
  body: text("body").notNull(),
  isClarificationRequest: boolean("is_clarification_request").notNull().default(false),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export type CaseMessage = typeof caseMessagesTable.$inferSelect;
