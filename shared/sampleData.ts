import { customAlphabet } from "nanoid";
import type { WeeklyHours } from "../drizzle/schema";
import { brand } from "./brand.config";
import { addDays, weekdayOf } from "./format";
import { officeClosed } from "./slots";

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

export type SampleBooking = {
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

export const sampleBookings: SampleBooking[] = [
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
export function officeMoment(date: string, minutes: number) {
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
export function notAfterNow(at: Date, minutesAgo: number) {
  const cap = Date.now() - minutesAgo * 60000;
  return at.getTime() > cap ? new Date(cap) : at;
}

/** Times people book online: lunch breaks and evenings. */
export const REQUEST_TIMES = [19 * 60 + 40, 12 * 60 + 15, 20 * 60 + 55, 7 * 60 + 50, 21 * 60 + 10, 13 * 60 + 5];

/** Working days (any sample provider works) from today, stepping forward or back. */
export function workingDay(today: string, offset: number) {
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
