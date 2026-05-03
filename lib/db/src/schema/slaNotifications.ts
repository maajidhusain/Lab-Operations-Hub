import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  jsonb,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type SlaNotificationStatus = "at_risk" | "overdue";

export type SlaNotificationPrefsJson = {
  inAppEnabled: boolean;
  recheckIntervalMinutes: number;
};

export const DEFAULT_SLA_NOTIFICATION_PREFS: SlaNotificationPrefsJson = {
  inAppEnabled: true,
  recheckIntervalMinutes: 15,
};

export const labNotificationPrefsTable = pgTable("lab_notification_prefs", {
  id: serial("id").primaryKey(),
  labId: integer("lab_id").notNull().unique(),
  prefs: jsonb("prefs").notNull().$type<SlaNotificationPrefsJson>(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type LabNotificationPrefs = typeof labNotificationPrefsTable.$inferSelect;

// Per (lab, case, status) state row used as the dedupe gate. We hold one row
// per case+status and stamp `lastAlertedAt` only when the previous stamp is
// older than 24h. A unique index on (labId, caseId, status) combined with
// `INSERT ... ON CONFLICT DO UPDATE ... WHERE last_alerted_at <= now() - 24h
// RETURNING` makes the suppression decision atomic, so concurrent scheduler /
// webhook / manual runs cannot double-fire within a true 24-hour rolling
// window. Suppression is keyed on (case, status), so an `at_risk` alert and a
// later transition to `overdue` are intentionally treated as distinct alerts.
export const slaAlertStateTable = pgTable(
  "sla_alert_state",
  {
    id: serial("id").primaryKey(),
    labId: integer("lab_id").notNull(),
    caseId: integer("case_id").notNull(),
    status: text("status").notNull(),
    lastAlertedAt: timestamp("last_alerted_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("sla_alert_state_uniq").on(t.labId, t.caseId, t.status),
  }),
);

export type SlaAlertState = typeof slaAlertStateTable.$inferSelect;

// Historical log of every alert that was actually fired. No uniqueness
// constraints — the dedupe decision lives in `sla_alert_state`.
export const slaNotificationsTable = pgTable(
  "sla_notifications",
  {
    id: serial("id").primaryKey(),
    labId: integer("lab_id").notNull(),
    caseId: integer("case_id").notNull(),
    status: text("status").notNull(),
    reason: text("reason").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    dismissed: boolean("dismissed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    labIdx: index("sla_notifications_lab_idx").on(t.labId, t.createdAt),
    caseIdx: index("sla_notifications_case_idx").on(t.caseId, t.status, t.createdAt),
  }),
);

export type SlaNotification = typeof slaNotificationsTable.$inferSelect;
