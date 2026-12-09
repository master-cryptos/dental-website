import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Only the project owner gets role "admin" (see server/db.ts → upsertUser).
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Index 0 = Sunday … 6 = Saturday. [start, end] minutes after midnight, or null when off. */
export type WeeklyHours = Array<[number, number] | null>;

export const providers = mysqlTable("providers", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  /** Short name used on slots, e.g. "Dr. Okafor". */
  shortName: varchar("shortName", { length: 60 }).notNull(),
  credential: varchar("credential", { length: 40 }).notNull().default(""),
  role: varchar("role", { length: 120 }).notNull().default(""),
  visitTypeKeys: json("visitTypeKeys").$type<string[]>().notNull(),
  hours: json("hours").$type<WeeklyHours>().notNull(),
  /** Dates off, "YYYY-MM-DD". */
  timeOff: json("timeOff").$type<string[]>().notNull(),
  sortOrder: int("sortOrder").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Provider = typeof providers.$inferSelect;

export const visitTypes = mysqlTable("visit_types", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  /** One short line: what happens in the visit. */
  summary: varchar("summary", { length: 160 }).notNull().default(""),
  durationMin: int("durationMin").notNull(),
  /** Price without insurance, in cents. 0 = free. */
  selfPayCents: int("selfPayCents").notNull().default(0),
  /** Same-day booking allowed (tooth pain). */
  sameDay: boolean("sameDay").notNull().default(false),
  sortOrder: int("sortOrder").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type VisitType = typeof visitTypes.$inferSelect;

export const insurancePlans = mysqlTable("insurance_plans", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  network: varchar("network", { length: 20 }).notNull().default("PPO"),
  sortOrder: int("sortOrder").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type InsurancePlan = typeof insurancePlans.$inferSelect;

export type HealthForm = {
  conditions: string[];
  none: boolean;
  medications: string;
};

export const BOOKING_STATUSES = ["requested", "confirmed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const COVERAGE_KINDS = ["insurance", "membership", "self_pay"] as const;
export type CoverageKind = (typeof COVERAGE_KINDS)[number];

export const bookings = mysqlTable(
  "bookings",
  {
    id: int("id").autoincrement().primaryKey(),
    /** Private status-page link: /r/:token */
    token: varchar("token", { length: 32 }).notNull().unique(),
    /** Short code for phone / text, e.g. BW-7K3Q */
    code: varchar("code", { length: 12 }).notNull().unique(),
    visitTypeId: int("visitTypeId").notNull(),
    providerId: int("providerId").notNull(),
    date: varchar("date", { length: 10 }).notNull(),
    startMin: int("startMin").notNull(),
    durationMin: int("durationMin").notNull(),
    status: mysqlEnum("status", BOOKING_STATUSES).notNull().default("requested"),
    coverage: mysqlEnum("coverage", COVERAGE_KINDS).notNull(),
    insurancePlanId: int("insurancePlanId"),
    /** Plan name snapshot, or the name typed for "Other plan". */
    insuranceName: varchar("insuranceName", { length: 120 }),
    memberId: varchar("memberId", { length: 64 }),
    firstName: varchar("firstName", { length: 80 }).notNull(),
    lastName: varchar("lastName", { length: 80 }).notNull(),
    /** "YYYY-MM-DD" */
    dob: varchar("dob", { length: 10 }).notNull(),
    phone: varchar("phone", { length: 32 }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    note: text("note"),
    health: json("health").$type<HealthForm | null>(),
    formsDone: boolean("formsDone").notNull().default(false),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [index("bookings_date_provider").on(t.date, t.providerId)]
);

export type Booking = typeof bookings.$inferSelect;
export type InsertBooking = typeof bookings.$inferInsert;

export const bookingEvents = mysqlTable(
  "booking_events",
  {
    id: int("id").autoincrement().primaryKey(),
    bookingId: int("bookingId").notNull(),
    /** requested | confirmed | moved | rescheduled | cancelled | forms */
    kind: varchar("kind", { length: 24 }).notNull(),
    detail: varchar("detail", { length: 255 }).notNull().default(""),
    actor: mysqlEnum("actor", ["patient", "office"]).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("booking_events_booking").on(t.bookingId)]
);

export type BookingEvent = typeof bookingEvents.$inferSelect;

/** Small key/value table; records which seed version already ran. */
export const appMeta = mysqlTable("app_meta", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: varchar("value", { length: 255 }).notNull(),
});
