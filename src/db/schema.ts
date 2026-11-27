import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export interface TimesheetApprover {
  label: string;
  name: string;
  title: string;
}

export const userRoleEnum = pgEnum("user_role", ["ADMIN", "USER"]);
export const aiRefineStatusEnum = pgEnum("ai_refine_status", ["SUCCESS", "ERROR", "ABORTED"]);
export const attendanceStatusEnum = pgEnum("attendance_status", [
  "HADIR",
  "CUTI",
  "SAKIT",
  "IZIN",
  "LIBUR",
]);
export const printTemplateEnum = pgEnum("print_template", ["standard", "full_calendar"]);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(true),
  image: text("image"),
  nip: varchar("nip", { length: 50 }),
  department: varchar("department", { length: 100 }),
  companyName: varchar("company_name", { length: 120 }),
  companyLogoUrl: text("company_logo_url"),
  signatureUrl: text("signature_url"),
  defaultStartTime: varchar("default_start_time", { length: 10 }).default("08:30"),
  defaultEndTime: varchar("default_end_time", { length: 10 }).default("17:30"),
  supervisorName: varchar("supervisor_name", { length: 120 }),
  approvers: jsonb("approvers").$type<TimesheetApprover[]>().notNull().default([]),
  printTemplate: printTemplateEnum("print_template").notNull().default("full_calendar"),
  role: userRoleEnum("role").notNull().default("USER"),
  isActive: boolean("is_active").notNull().default(true),
  banned: boolean("banned").notNull().default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  impersonatedBy: text("impersonated_by"),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const timesheetEntries = pgTable(
  "timesheet_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    workDate: date("work_date", { mode: "string" }).notNull(),
    startTime: varchar("start_time", { length: 10 }),
    endTime: varchar("end_time", { length: 10 }),
    attendanceStatus: attendanceStatusEnum("attendance_status").notNull().default("HADIR"),
    supervisor: varchar("supervisor", { length: 120 }),
    notes: varchar("notes", { length: 255 }),
    rawTask: text("raw_task"),
    refinedTask: text("refined_task").notNull(),
    wasAiRefined: boolean("was_ai_refined").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_timesheet_user_date").on(table.userId, table.workDate)],
);

export const aiRefineLogs = pgTable(
  "ai_refine_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    modelName: varchar("model_name", { length: 64 }).notNull(),
    inputChars: integer("input_chars").notNull(),
    outputChars: integer("output_chars"),
    durationMs: integer("duration_ms"),
    status: aiRefineStatusEnum("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_ai_logs_user_created").on(table.userId, table.createdAt)],
);

export type UserRecord = typeof user.$inferSelect;
export type TimesheetEntryRecord = typeof timesheetEntries.$inferSelect;
export type AiRefineLogRecord = typeof aiRefineLogs.$inferSelect;
