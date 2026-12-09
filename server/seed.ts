/**
 * Sample data for Brightwater Family Dental (all fictional).
 *
 * Runs once, automatically, on server start when the seed version is not yet
 * recorded and the tables are empty. Booking dates are placed relative to
 * "today" in the office time zone, so a fresh copy always looks alive.
 *
 * Edit the lists below to change what a fresh copy starts with.
 * Clear the sample bookings later with: pnpm sample:clear
 */
import { eq, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import {
  appMeta,
  bookingEvents,
  bookings,
  insurancePlans,
  providers,
  visitTypes,
  type HealthForm,
  type WeeklyHours,
} from "../drizzle/schema";
import { brand } from "@shared/brand.config";
import { addDays, officeNow, weekdayOf } from "@shared/format";
import { getDb } from "./db";
import { freeStarts, officeClosed, type Busy } from "./slots";

export const SEED_VERSION = "v1";

const h = (a: number, b: number): [number, number] => [a * 60, b * 60];

export const sampleVisitTypes = [
  {
    key: "new-patient",
    name: "New patient visit",
    summary: "Exam, cleaning and x-rays with your dentist",
    durationMin: 90,
    selfPayCents: 28900,
    sameDay: false,
    sortOrder: 1,
  },
  {
    key: "cleaning",
    name: "Cleaning & checkup",
    summary: "Cleaning with the hygienist and a quick check",
    durationMin: 60,
    selfPayCents: 16500,
    sameDay: false,
    sortOrder: 2,
  },
  {
    key: "emergency",
    name: "Tooth pain",
    summary: "Same-day emergency exam and x-ray",
    durationMin: 30,
    selfPayCents: 12900,
    sameDay: true,
    sortOrder: 3,
  },
  {
    key: "whitening",
    name: "Whitening consult",
    summary: "Shade check and options, no treatment that day",
    durationMin: 30,
    selfPayCents: 0,
    sameDay: false,
    sortOrder: 4,
  },
];

const week = (days: Partial<Record<number, [number, number]>>): WeeklyHours =>
  [0, 1, 2, 3, 4, 5, 6].map(d => days[d] ?? null);

export const sampleProviders = [
  {
    name: "Dr. Maya Okafor",
    shortName: "Dr. Okafor",
    credential: "DDS",
    role: "Family dentist",
    visitTypeKeys: ["new-patient", "emergency", "whitening"],
    hours: week({ 1: h(8, 17), 2: h(8, 17), 3: h(8, 17), 4: h(7, 16) }),
    sortOrder: 1,
  },
  {
    name: "Dr. Daniel Reyes",
    shortName: "Dr. Reyes",
    credential: "DMD",
    role: "Family & cosmetic dentist",
    visitTypeKeys: ["new-patient", "emergency", "whitening"],
    hours: week({ 2: h(10, 19), 3: h(8, 17), 4: h(7, 16), 5: h(7, 13) }),
    sortOrder: 2,
  },
  {
    name: "Hannah Lindqvist",
    shortName: "Hannah",
    credential: "RDH",
    role: "Dental hygienist",
    visitTypeKeys: ["cleaning"],
    hours: week({ 1: h(8, 17), 2: h(10, 19), 3: h(8, 17), 4: h(7, 16), 5: h(7, 13) }),
    sortOrder: 3,
  },
];

export const samplePlans = [
  "Lakeshore Dental PPO",
  "Granite Mutual Dental",
  "Evergreen Benefit PPO",
  "Northfield Care Dental",
  "Summit Shield PPO",
  "Prairie State Dental",
  "Keystone Family Dental Plan",
  "Harborline Dental PPO",
];

type SampleBooking = {
  /** Working-day offset from today (negative = past). */
  day: number;
  visit: string;
  at: number; // preferred start, minutes
  status: "requested" | "confirmed" | "cancelled";
  first: string;
  last: string;
  dob: string;
  phone: string;
  coverage: "insurance" | "membership" | "self_pay";
  plan?: number; // index into samplePlans
  note?: string;
  forms: boolean;
  conditions?: string[];
  rescheduled?: boolean;
};

const sampleBookings: SampleBooking[] = [
  { day: -2, visit: "new-patient", at: 480, status: "confirmed", first: "Priya", last: "Raman", dob: "1988-03-14", phone: "6085550101", coverage: "insurance", plan: 0, forms: true, conditions: [] },
  { day: -2, visit: "cleaning", at: 600, status: "confirmed", first: "Tom", last: "Kowalski", dob: "1961-09-02", phone: "6085550102", coverage: "insurance", plan: 3, forms: true, conditions: ["bp"] },
  { day: -2, visit: "whitening", at: 840, status: "cancelled", first: "Jordan", last: "Lee", dob: "1995-07-21", phone: "6085550103", coverage: "self_pay", forms: false },
  { day: -1, visit: "emergency", at: 540, status: "confirmed", first: "Marcus", last: "Bell", dob: "1979-12-05", phone: "6085550104", coverage: "membership", forms: true, conditions: [], note: "Lower left molar, sharp pain when chewing." },
  { day: -1, visit: "cleaning", at: 840, status: "confirmed", first: "Grace", last: "O'Connell", dob: "2012-05-30", phone: "6085550105", coverage: "insurance", plan: 1, forms: true, conditions: ["nervous"] },
  { day: 0, visit: "new-patient", at: 480, status: "confirmed", first: "Elena", last: "Vasquez", dob: "1991-01-18", phone: "6085550106", coverage: "insurance", plan: 2, forms: true, conditions: ["allergy"] },
  { day: 0, visit: "cleaning", at: 540, status: "confirmed", first: "Kevin", last: "Tran", dob: "1984-10-09", phone: "6085550107", coverage: "insurance", plan: 4, forms: true, conditions: [] },
  { day: 0, visit: "new-patient", at: 810, status: "confirmed", first: "Aisha", last: "Mohammed", dob: "1999-06-27", phone: "6085550108", coverage: "self_pay", forms: false },
  { day: 0, visit: "emergency", at: 930, status: "requested", first: "Luis", last: "Herrera", dob: "1973-04-11", phone: "6085550109", coverage: "insurance", plan: 5, forms: true, conditions: ["thinners"], note: "Chipped front tooth this morning, a little sensitive." },
  { day: 1, visit: "new-patient", at: 540, status: "confirmed", first: "Danielle", last: "Washington", dob: "1986-08-15", phone: "6085550110", coverage: "insurance", plan: 0, forms: true, conditions: [], rescheduled: true },
  { day: 1, visit: "cleaning", at: 600, status: "requested", first: "Sam", last: "Nguyen", dob: "2009-02-03", phone: "6085550111", coverage: "membership", forms: false },
  { day: 1, visit: "whitening", at: 780, status: "requested", first: "Rosa", last: "Delgado", dob: "1993-11-22", phone: "6085550112", coverage: "self_pay", forms: true, conditions: [] },
  { day: 1, visit: "cleaning", at: 840, status: "confirmed", first: "Ben", last: "Schaefer", dob: "1958-03-08", phone: "6085550113", coverage: "insurance", plan: 6, forms: true, conditions: ["heart", "joint"] },
  { day: 2, visit: "new-patient", at: 600, status: "requested", first: "Mei", last: "Chen", dob: "1990-09-19", phone: "6085550114", coverage: "insurance", plan: 7, forms: false },
  { day: 2, visit: "cleaning", at: 480, status: "confirmed", first: "Tyler", last: "Jackson", dob: "1997-12-01", phone: "6085550115", coverage: "insurance", plan: 2, forms: true, conditions: [] },
  { day: 3, visit: "new-patient", at: 780, status: "requested", first: "Hailey", last: "Brooks", dob: "2001-04-25", phone: "6085550116", coverage: "membership", forms: true, conditions: ["pregnant"] },
  { day: 3, visit: "emergency", at: 540, status: "cancelled", first: "Omar", last: "Haddad", dob: "1982-07-07", phone: "6085550117", coverage: "self_pay", forms: false },
  { day: 5, visit: "cleaning", at: 600, status: "confirmed", first: "Nora", last: "Lindgren", dob: "1969-01-30", phone: "6085550118", coverage: "insurance", plan: 1, forms: true, conditions: ["diabetes"] },
  { day: 7, visit: "new-patient", at: 540, status: "requested", first: "Andre", last: "Dubois", dob: "1987-05-16", phone: "6085550119", coverage: "insurance", plan: 4, forms: false },
];

const code = customAlphabet("23456789ABCDEFGHJKMNPQRSTUVWXYZ", 4);
const token = customAlphabet("abcdefghijkmnopqrstuvwxyz23456789", 24);
export const newBookingCode = () => `BW-${code()}`;
export const newBookingToken = () => token();

/** A wall-clock moment in the office time zone ("YYYY-MM-DD" + minutes) as a real Date. */
function officeMoment(date: string, minutes: number) {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: brand.timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value ?? 0);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return new Date(guess - (shown - guess));
}

/** Keeps sample history in the past. */
function notAfterNow(at: Date, minutesAgo: number) {
  const cap = Date.now() - minutesAgo * 60000;
  return at.getTime() > cap ? new Date(cap) : at;
}

/** Times people book online: lunch breaks and evenings. */
const REQUEST_TIMES = [19 * 60 + 40, 12 * 60 + 15, 20 * 60 + 55, 7 * 60 + 50, 21 * 60 + 10, 13 * 60 + 5];

/** Working days (any sample provider works) from today, stepping forward or back. */
function workingDay(today: string, offset: number) {
  const works = (d: string) => !officeClosed(d) && sampleProviders.some(p => p.hours[weekdayOf(d)] !== null);
  let d = today;
  if (offset >= 0) {
    while (!works(d)) d = addDays(d, 1);
    for (let i = 0; i < offset; i++) {
      d = addDays(d, 1);
      while (!works(d)) d = addDays(d, 1);
    }
  } else {
    for (let i = 0; i < -offset; i++) {
      d = addDays(d, -1);
      while (!works(d)) d = addDays(d, -1);
    }
  }
  return d;
}

export async function ensureSeed() {
  const db = await getDb();
  if (!db) return;
  const done = await db.select().from(appMeta).where(eq(appMeta.key, "seed"));
  if (done.length > 0) return;

  const count = async (t: typeof providers | typeof bookings | typeof visitTypes | typeof insurancePlans) =>
    Number((await db.select({ n: sql<number>`count(*)` }).from(t))[0]?.n ?? 0);
  const existing = (await Promise.all([providers, visitTypes, insurancePlans, bookings].map(count))).some(n => n > 0);
  if (existing) {
    await db.insert(appMeta).values({ key: "seed", value: `${SEED_VERSION}-skipped` });
    return;
  }

  await db.insert(visitTypes).values(sampleVisitTypes);
  await db.insert(providers).values(sampleProviders.map(p => ({ ...p, timeOff: [] })));
  await db.insert(insurancePlans).values(samplePlans.map((name, i) => ({ name, sortOrder: i + 1 })));

  const vts = await db.select().from(visitTypes);
  const provs = await db.select().from(providers);
  const plans = await db.select().from(insurancePlans);
  const today = officeNow().date;
  const busy: Busy[] = [];
  const healthFor = (s: SampleBooking): HealthForm | null =>
    s.forms
      ? { conditions: s.conditions ?? [], none: (s.conditions ?? []).length === 0, medications: s.conditions?.includes("thinners") ? "Warfarin 5 mg" : "" }
      : null;

  let made = 0;
  for (const s of sampleBookings) {
    const vt = vts.find(v => v.key === s.visit);
    if (!vt) continue;
    const date = workingDay(today, s.day);
    let placed: { providerId: number; t: number } | null = null;
    for (const p of provs.filter(p => p.visitTypeKeys.includes(s.visit))) {
      const starts = freeStarts(p, date, vt.durationMin, busy, null);
      const t = starts.find(x => x >= s.at) ?? starts[0];
      if (t !== undefined) {
        placed = { providerId: p.id, t };
        break;
      }
    }
    if (!placed) continue;
    busy.push({ providerId: placed.providerId, date, startMin: placed.t, durationMin: vt.durationMin });

    const plan = s.coverage === "insurance" && s.plan !== undefined ? plans[s.plan] : undefined;

    // History in believable hours: patients book at lunch or in the evening,
    // the front desk confirms the next working morning, pain visits same day.
    const urgentToday = vt.sameDay && date <= today;
    const reqDate = urgentToday ? date : addDays(date <= today ? date : today, -(2 + (made % 3)));
    const reqMin = urgentToday ? Math.max(7 * 60 + 20, placed.t - 300) : REQUEST_TIMES[made % REQUEST_TIMES.length];
    const created = notAfterNow(officeMoment(reqDate, reqMin), 40);
    const after = (min: number, capAgo: number) => notAfterNow(new Date(created.getTime() + min * 60000), capAgo);
    let confirmAt: Date;
    if (urgentToday) {
      confirmAt = after(25, 15);
    } else {
      const confirmDate = workingDay(reqDate, 1);
      let confirmMin = 8 * 60 + 10 + ((made * 11) % 70);
      if (confirmDate === date) confirmMin = Math.min(confirmMin, placed.t - 45);
      confirmAt = notAfterNow(officeMoment(confirmDate, confirmMin), 15);
    }
    const cancelAt = notAfterNow(officeMoment(workingDay(reqDate, 1), 12 * 60 + 40), 10);

    const [res] = await db.insert(bookings).values({
      token: newBookingToken(),
      code: newBookingCode(),
      visitTypeId: vt.id,
      providerId: placed.providerId,
      date,
      startMin: placed.t,
      durationMin: vt.durationMin,
      status: s.status,
      coverage: s.coverage,
      insurancePlanId: plan?.id ?? null,
      insuranceName: plan?.name ?? null,
      memberId: plan ? `XK${4100 + made * 37}${made % 9}` : null,
      firstName: s.first,
      lastName: s.last,
      dob: s.dob,
      phone: s.phone,
      email: `${s.first}.${s.last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@example.com",
      note: s.note ?? null,
      health: healthFor(s),
      formsDone: s.forms,
      createdAt: created,
    });
    const bookingId = Number((res as { insertId: number }).insertId);
    const events: Array<typeof bookingEvents.$inferInsert> = [
      { bookingId, kind: "requested", detail: "Request sent online", actor: "patient", createdAt: created },
    ];
    if (s.rescheduled) {
      events.push({ bookingId, kind: "rescheduled", detail: "Moved to a later time", actor: "patient", createdAt: after(35, 25) });
    }
    if (s.forms) {
      events.push({ bookingId, kind: "forms", detail: "Health history done", actor: "patient", createdAt: after(12, 30) });
    }
    if (s.status === "confirmed") {
      events.push({ bookingId, kind: "confirmed", detail: "Confirmed by the front desk", actor: "office", createdAt: confirmAt });
    }
    if (s.status === "cancelled") {
      events.push({ bookingId, kind: "cancelled", detail: "Cancelled by patient", actor: "patient", createdAt: cancelAt });
    }
    await db.insert(bookingEvents).values(events);
    made++;
  }

  await db.insert(appMeta).values({ key: "seed", value: SEED_VERSION });
  console.log(`[Seed] Sample data added: ${provs.length} providers, ${vts.length} visit types, ${plans.length} plans, ${made} bookings.`);
}
