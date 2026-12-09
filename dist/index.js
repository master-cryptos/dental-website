// server/_core/index.ts
import "dotenv/config";
import { createServer } from "http";

// server/_core/app.ts
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";

// shared/const.ts
var COOKIE_NAME = "webdev_app_session";
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var AXIOS_TIMEOUT_MS = 3e4;
var UNAUTHED_ERR_MSG = "Please login (10001)";
var NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";
var OAUTH_STATE_COOKIE = "__Host-oauth_state";
var decodeOAuthState = (state) => {
  let decoded;
  try {
    decoded = atob(state);
  } catch {
    return { redirectUri: "" };
  }
  try {
    const parsed = JSON.parse(decoded);
    if (parsed && typeof parsed.redirectUri === "string") return parsed;
  } catch {
  }
  return { redirectUri: decoded };
};

// shared/brand.config.ts
var brand = {
  name: "Harborline Dental",
  shortName: "Harborline",
  /** Lowercase wordmark text used next to the mark in the header. */
  wordmark: "harborline",
  wordmarkSuffix: "dental",
  logo: {
    wordmark: "/brand/logo.svg",
    mark: "/brand/mark.svg"
  },
  tagline: "Modern care, calmly delivered.",
  hero: {
    headline: "Start your care with a calmer first visit.",
    subline: "A clear, comfortable new-patient experience with exam, cleaning and x-rays coordinated in one visit.",
    /** Free Unsplash photo by Benyamin Bohlouli, imported locally for reliable loading. */
    image: "/images/hero-clinic.webp",
    imageAlt: "Bright modern dental treatment room with white cabinetry and a blue dental chair"
  },
  contact: {
    phoneDisplay: "(608) 555-0142",
    phoneE164: "+16085550142",
    /** Number used for sms: links. */
    smsE164: "+16085550142",
    /** WhatsApp number, digits only with country code. */
    whatsapp: "16085550142",
    email: "frontdesk@example.com"
  },
  address: {
    street: "418 Lakeside Avenue",
    /** Second address line (suite, floor). Leave "" if none. */
    suite: "Suite 200",
    city: "Madison",
    state: "WI",
    zip: "53704",
    mapUrl: "https://maps.google.com/?q=418+Lakeside+Avenue+Madison+WI+53704",
    arrival: "Free parking behind the building. Elevator to the 2nd floor."
  },
  /** Front-desk opening hours shown on the site. [open, close] in minutes after midnight, null = closed. */
  officeHours: {
    0: null,
    1: [8 * 60, 17 * 60],
    2: [8 * 60, 19 * 60],
    3: [8 * 60, 17 * 60],
    4: [7 * 60, 16 * 60],
    5: [7 * 60, 13 * 60],
    6: null
  },
  locale: "en-US",
  currency: "USD",
  timeZone: "America/Chicago",
  scheduling: {
    /** Slots start every N minutes. */
    slotStepMinutes: 30,
    /** How many days ahead patients can book. */
    bookingWindowDays: 21,
    /** Earliest booking for regular visits, in minutes from now. */
    leadMinutes: 120,
    /** Earliest booking for same-day visit types (tooth pain), in minutes from now. */
    sameDayLeadMinutes: 30,
    /** Office-wide lunch break, no slots overlap it. */
    lunch: { start: 12 * 60, end: 13 * 60 },
    /** Whole office closed (holidays). No one can book these days. */
    closedDates: [
      "2026-11-26",
      // Thanksgiving
      "2026-12-24",
      // Christmas Eve
      "2026-12-25",
      // Christmas Day
      "2027-01-01",
      // New Year's Day
      "2027-05-31",
      // Memorial Day
      "2027-07-05",
      // Independence Day (observed)
      "2027-09-06",
      // Labor Day
      "2027-11-25",
      // Thanksgiving
      "2027-12-24"
      // Christmas (observed)
    ],
    /** Shown on the status page while a request waits. */
    confirmPromise: "We confirm by text within one business day.",
    /** Shown on the status page once the office confirms. */
    confirmedNote: "You're all set. Please come 10 minutes early."
  },
  /** What to bring, shown on the status page. */
  visitPrep: {
    insurance: "Bring your insurance card and a photo ID.",
    other: "Bring a photo ID."
  },
  /** In-house plan for patients without insurance. Display only, no payments. */
  membership: {
    name: "Brightwater Membership",
    priceYear: 329,
    childPriceYear: 249,
    childAge: 14,
    includes: [
      "2 exams and cleanings a year",
      "All routine x-rays",
      "1 emergency exam",
      "15% off fillings, crowns and whitening"
    ]
  },
  /** Money text. This template takes no online payments. */
  payment: {
    insurance: "We bill your plan after the visit. Your copay is due at checkout.",
    membership: "Sign up at the front desk on your first visit.",
    selfPay: "Pay at checkout. Card, HSA/FSA card or cash."
  },
  /** Short medical-history checklist for new patients. Keep it minimal. */
  healthQuestions: [
    { key: "heart", label: "Heart condition or pacemaker" },
    { key: "bp", label: "High blood pressure" },
    { key: "diabetes", label: "Diabetes" },
    { key: "thinners", label: "Blood thinners" },
    { key: "joint", label: "Artificial joint or heart valve" },
    { key: "pregnant", label: "Pregnant or nursing" },
    { key: "allergy", label: "Allergic to penicillin or latex" },
    { key: "nervous", label: "Nervous about dental visits" }
  ],
  privacy: {
    hipaa: "We protect your health information under HIPAA. Your answers go only to our care team and are used only for your treatment.",
    lastUpdated: "November 2, 2026"
  },
  social: {
    instagram: "https://www.instagram.com/",
    facebook: "https://www.facebook.com/"
  },
  theme: {
    colors: {
      /** Braun white — page body */
      paper: "#F5F4F0",
      /** Light grey — housings, secondary keys */
      housing: "#D9D8D3",
      /** Graphite — text, primary keys */
      graphite: "#2E2E2E",
      /** Signal orange — the one small "selected / waiting" dot */
      signal: "#E8641B",
      /** Signal green — "confirmed / done" */
      go: "#3B9A5B"
    },
    fonts: {
      headline: "Manrope",
      body: "Inter"
    }
  },
  seo: {
    title: "Harborline Dental \u2014 A calmer first visit starts here",
    description: "Harborline Dental makes it easy to book a comfortable first visit, from routine exams and cleanings to tooth-pain appointments and whitening consultations."
  },
  /** Where the sample rows for database lists live. */
  seedFile: "server/seed.ts"
};

// shared/format.ts
var pad = (n) => String(n).padStart(2, "0");
function parseDay(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function toDay(d) {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
function addDays(date, n) {
  const d = parseDay(date);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
}
function weekdayOf(date) {
  return parseDay(date).getUTCDay();
}
function officeNow(timeZone = brand.timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(/* @__PURE__ */ new Date());
  const get = (t2) => parts.find((p) => p.type === t2)?.value ?? "00";
  const hour = Number(get("hour")) % 24;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + Number(get("minute"))
  };
}
var WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function formatDayShort(date) {
  const d = parseDay(date);
  return `${WEEKDAY_SHORT[d.getUTCDay()]}, ${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}
function formatTime(minutes) {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 < 12 ? "am" : "pm";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}
function formatPhone(raw) {
  const digits = raw.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (digits.length !== 10) return raw;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// shared/sampleData.ts
import { customAlphabet } from "nanoid";

// shared/slots.ts
var overlaps = (a, aLen, b, bLen) => a < b + bLen && b < a + aLen;
var officeClosed = (date) => brand.scheduling.closedDates.includes(date);
function providersFor(visitKey, providers2, providerId) {
  return providers2.filter(
    (p) => p.active && p.visitTypeKeys.includes(visitKey) && (providerId == null || p.id === providerId)
  );
}
function freeStarts(provider, date, durationMin, busy, earliest) {
  const out = [];
  if (officeClosed(date) || provider.timeOff.includes(date)) return out;
  const hours = provider.hours[weekdayOf(date)];
  if (!hours) return out;
  if (earliest && date < earliest.date) return out;
  const step = brand.scheduling.slotStepMinutes;
  const { lunch } = brand.scheduling;
  const [open, close] = hours;
  const first = Math.ceil(open / step) * step;
  const mine = busy.filter((b) => b.providerId === provider.id && b.date === date);
  for (let t2 = first; t2 + durationMin <= close; t2 += step) {
    if (overlaps(t2, durationMin, lunch.start, lunch.end - lunch.start)) continue;
    if (earliest && date === earliest.date && t2 < earliest.minutes) continue;
    if (mine.some((b) => overlaps(t2, durationMin, b.startMin, b.durationMin))) continue;
    out.push(t2);
  }
  return out;
}
function earliestFor(visit) {
  const now = officeNow();
  const lead = visit.sameDay ? brand.scheduling.sameDayLeadMinutes : brand.scheduling.leadMinutes;
  const total = now.minutes + lead;
  if (total >= 24 * 60) return { date: addDays(now.date, 1), minutes: total - 24 * 60 };
  return { date: now.date, minutes: total };
}
function buildAvailability(opts) {
  const pool = providersFor(opts.visit.key, opts.providers, opts.providerId);
  const earliest = opts.earliest ?? earliestFor(opts.visit);
  const duration = opts.durationMin ?? opts.visit.durationMin;
  const result = [];
  for (let i = 0; i < opts.days; i++) {
    const date = addDays(opts.from, i);
    const wd = weekdayOf(date);
    const map = /* @__PURE__ */ new Map();
    let open = false;
    for (const p of pool) {
      if (p.hours[wd] && !p.timeOff.includes(date) && !officeClosed(date)) open = true;
      for (const t2 of freeStarts(p, date, duration, opts.busy, earliest)) {
        const list = map.get(t2) ?? [];
        list.push(p.id);
        map.set(t2, list);
      }
    }
    const slots = Array.from(map.entries()).sort((a, b) => a[0] - b[0]).map(([t2, p]) => ({ t: t2, p }));
    result.push({ date, open, slots });
  }
  return result;
}
function isSlotFree(opts) {
  if (!opts.provider.active || !opts.provider.visitTypeKeys.includes(opts.visit.key)) return false;
  const earliest = opts.earliest === void 0 ? earliestFor(opts.visit) : opts.earliest;
  return freeStarts(opts.provider, opts.date, opts.durationMin, opts.busy, earliest).includes(opts.startMin);
}

// shared/sampleData.ts
var h = (a, b) => [a * 60, b * 60];
var sampleVisitTypes = [
  {
    key: "new-patient",
    name: "New patient visit",
    summary: "Exam, cleaning and x-rays with your dentist",
    durationMin: 90,
    selfPayCents: 28900,
    sameDay: false,
    sortOrder: 1
  },
  {
    key: "cleaning",
    name: "Cleaning & checkup",
    summary: "Cleaning with the hygienist and a quick check",
    durationMin: 60,
    selfPayCents: 16500,
    sameDay: false,
    sortOrder: 2
  },
  {
    key: "emergency",
    name: "Tooth pain",
    summary: "Same-day emergency exam and x-ray",
    durationMin: 30,
    selfPayCents: 12900,
    sameDay: true,
    sortOrder: 3
  },
  {
    key: "whitening",
    name: "Whitening consult",
    summary: "Shade check and options, no treatment that day",
    durationMin: 30,
    selfPayCents: 0,
    sameDay: false,
    sortOrder: 4
  }
];
var week = (days) => [0, 1, 2, 3, 4, 5, 6].map((d) => days[d] ?? null);
var sampleProviders = [
  {
    name: "Dr. Maya Okafor",
    shortName: "Dr. Okafor",
    credential: "DDS",
    role: "Family dentist",
    visitTypeKeys: ["new-patient", "emergency", "whitening"],
    hours: week({ 1: h(8, 17), 2: h(8, 17), 3: h(8, 17), 4: h(7, 16) }),
    sortOrder: 1
  },
  {
    name: "Dr. Daniel Reyes",
    shortName: "Dr. Reyes",
    credential: "DMD",
    role: "Family & cosmetic dentist",
    visitTypeKeys: ["new-patient", "emergency", "whitening"],
    hours: week({ 2: h(10, 19), 3: h(8, 17), 4: h(7, 16), 5: h(7, 13) }),
    sortOrder: 2
  },
  {
    name: "Hannah Lindqvist",
    shortName: "Hannah",
    credential: "RDH",
    role: "Dental hygienist",
    visitTypeKeys: ["cleaning"],
    hours: week({ 1: h(8, 17), 2: h(10, 19), 3: h(8, 17), 4: h(7, 16), 5: h(7, 13) }),
    sortOrder: 3
  }
];
var samplePlans = [
  "Lakeshore Dental PPO",
  "Granite Mutual Dental",
  "Evergreen Benefit PPO",
  "Northfield Care Dental",
  "Summit Shield PPO",
  "Prairie State Dental",
  "Keystone Family Dental Plan",
  "Harborline Dental PPO"
];
var sampleBookings = [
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
  { day: 7, visit: "new-patient", at: 540, status: "requested", first: "Andre", last: "Dubois", dob: "1987-05-16", phone: "6085550119", coverage: "insurance", plan: 4, forms: false }
];
var code = customAlphabet("23456789ABCDEFGHJKMNPQRSTUVWXYZ", 4);
var token = customAlphabet("abcdefghijkmnopqrstuvwxyz23456789", 24);
var newBookingCode = () => `BW-${code()}`;
var newBookingToken = () => token();
function officeMoment(date, minutes) {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: brand.timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).formatToParts(new Date(guess));
  const get = (t2) => Number(parts.find((p) => p.type === t2)?.value ?? 0);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return new Date(guess - (shown - guess));
}
function notAfterNow(at, minutesAgo) {
  const cap = Date.now() - minutesAgo * 6e4;
  return at.getTime() > cap ? new Date(cap) : at;
}
var REQUEST_TIMES = [19 * 60 + 40, 12 * 60 + 15, 20 * 60 + 55, 7 * 60 + 50, 21 * 60 + 10, 13 * 60 + 5];
function workingDay(today, offset) {
  const works = (d2) => !officeClosed(d2) && sampleProviders.some((p) => p.hours[weekdayOf(d2)] !== null);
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

// shared/demoStore.ts
var DemoStoreError = class extends Error {
  constructor(code2, message) {
    super(message);
    this.code = code2;
    this.name = "DemoStoreError";
  }
};
var STORAGE_KEY = "brightwater-demo-state-v1";
function buildStaticCatalog() {
  const now = /* @__PURE__ */ new Date();
  const visitTypes2 = sampleVisitTypes.map((v, i) => ({
    id: i + 1,
    key: v.key,
    name: v.name,
    summary: v.summary,
    durationMin: v.durationMin,
    selfPayCents: v.selfPayCents,
    sameDay: v.sameDay,
    sortOrder: v.sortOrder,
    active: true,
    createdAt: now,
    updatedAt: now
  }));
  const providers2 = sampleProviders.map((p, i) => ({
    id: i + 1,
    name: p.name,
    shortName: p.shortName,
    credential: p.credential,
    role: p.role,
    visitTypeKeys: [...p.visitTypeKeys],
    hours: p.hours.map((h2) => h2 ? [...h2] : null),
    timeOff: [],
    sortOrder: p.sortOrder,
    active: true,
    createdAt: now,
    updatedAt: now
  }));
  const plans = samplePlans.map((name, i) => ({
    id: i + 1,
    name,
    network: "PPO",
    sortOrder: i + 1,
    active: true,
    createdAt: now
  }));
  return { visitTypes: visitTypes2, providers: providers2, plans };
}
function buildSeedState(vts, provs, plans) {
  const today = officeNow().date;
  const busy = [];
  const bookings2 = [];
  const events = [];
  let nextBookingId = 1;
  let nextEventId = 1;
  let made = 0;
  const healthFor = (s) => s.forms ? {
    conditions: s.conditions ?? [],
    none: (s.conditions ?? []).length === 0,
    medications: s.conditions?.includes("thinners") ? "Warfarin 5 mg" : ""
  } : null;
  for (const s of sampleBookings) {
    const vt = vts.find((v) => v.key === s.visit);
    if (!vt) continue;
    const date = workingDay(today, s.day);
    let placed = null;
    for (const p of provs.filter((p2) => p2.visitTypeKeys.includes(s.visit))) {
      const starts = freeStarts(p, date, vt.durationMin, busy, null);
      const t2 = starts.find((x) => x >= s.at) ?? starts[0];
      if (t2 !== void 0) {
        placed = { providerId: p.id, t: t2 };
        break;
      }
    }
    if (!placed) continue;
    busy.push({ providerId: placed.providerId, date, startMin: placed.t, durationMin: vt.durationMin });
    const plan = s.coverage === "insurance" && s.plan !== void 0 ? plans[s.plan] : void 0;
    const urgentToday = vt.sameDay && date <= today;
    const reqDate = urgentToday ? date : addDays(date <= today ? date : today, -(2 + made % 3));
    const reqMin = urgentToday ? Math.max(7 * 60 + 20, placed.t - 300) : REQUEST_TIMES[made % REQUEST_TIMES.length];
    const created = notAfterNow(officeMoment(reqDate, reqMin), 40);
    const after = (min, capAgo) => notAfterNow(new Date(created.getTime() + min * 6e4), capAgo);
    let confirmAt;
    if (urgentToday) {
      confirmAt = after(25, 15);
    } else {
      const confirmDate = workingDay(reqDate, 1);
      let confirmMin = 8 * 60 + 10 + made * 11 % 70;
      if (confirmDate === date) confirmMin = Math.min(confirmMin, placed.t - 45);
      confirmAt = notAfterNow(officeMoment(confirmDate, confirmMin), 15);
    }
    const cancelAt = notAfterNow(officeMoment(workingDay(reqDate, 1), 12 * 60 + 40), 10);
    const bookingId = nextBookingId++;
    bookings2.push({
      id: bookingId,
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
      updatedAt: created
    });
    events.push({
      id: nextEventId++,
      bookingId,
      kind: "requested",
      detail: "Request sent online",
      actor: "patient",
      createdAt: created
    });
    if (s.rescheduled) {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "rescheduled",
        detail: "Moved to a later time",
        actor: "patient",
        createdAt: after(35, 25)
      });
    }
    if (s.forms) {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "forms",
        detail: "Health history done",
        actor: "patient",
        createdAt: after(12, 30)
      });
    }
    if (s.status === "confirmed") {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "confirmed",
        detail: "Confirmed by the front desk",
        actor: "office",
        createdAt: confirmAt
      });
    }
    if (s.status === "cancelled") {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "cancelled",
        detail: "Cancelled by patient",
        actor: "patient",
        createdAt: cancelAt
      });
    }
    made++;
  }
  return {
    seedDate: today,
    nextBookingId: Math.max(nextBookingId, 1e3),
    nextEventId: Math.max(nextEventId, 1e3),
    bookings: bookings2,
    events
  };
}
function hydrateDates(raw) {
  return {
    ...raw,
    bookings: raw.bookings.map((b) => ({
      ...b,
      createdAt: new Date(b.createdAt),
      updatedAt: new Date(b.updatedAt)
    })),
    events: raw.events.map((e) => ({
      ...e,
      createdAt: new Date(e.createdAt)
    }))
  };
}
function createDemoStore(storage) {
  const { visitTypes: visitTypes2, providers: providers2, plans } = buildStaticCatalog();
  let memoryState = null;
  const loadState = () => {
    const today = officeNow().date;
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = hydrateDates(JSON.parse(raw));
          if (parsed.seedDate === today) return parsed;
          const userBookings = parsed.bookings.filter((b) => b.id >= 1e3);
          const userIds = new Set(userBookings.map((b) => b.id));
          const userEvents = parsed.events.filter((e) => userIds.has(e.bookingId));
          const fresh2 = buildSeedState(visitTypes2, providers2, plans);
          const merged = {
            seedDate: today,
            nextBookingId: Math.max(fresh2.nextBookingId, parsed.nextBookingId),
            nextEventId: Math.max(fresh2.nextEventId, parsed.nextEventId),
            bookings: [...fresh2.bookings, ...userBookings],
            events: [...fresh2.events, ...userEvents]
          };
          storage.setItem(STORAGE_KEY, JSON.stringify(merged));
          return merged;
        }
      } catch {
      }
      const fresh = buildSeedState(visitTypes2, providers2, plans);
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      } catch {
      }
      return fresh;
    }
    if (!memoryState || memoryState.seedDate !== today) {
      memoryState = buildSeedState(visitTypes2, providers2, plans);
    }
    return memoryState;
  };
  const saveState = (state) => {
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
      }
    } else {
      memoryState = state;
    }
  };
  const busyInRange = (state, from, to, excludeId) => state.bookings.filter((b) => b.date >= from && b.date <= to && b.status !== "cancelled" && b.id !== excludeId).map((b) => ({
    id: b.id,
    providerId: b.providerId,
    date: b.date,
    startMin: b.startMin,
    durationMin: b.durationMin
  }));
  const isPastBooking = (b) => {
    const now = officeNow();
    return b.date < now.date || b.date === now.date && b.startMin < now.minutes;
  };
  const publicProvider2 = (p) => ({
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    credential: p.credential,
    role: p.role,
    visitTypeKeys: p.visitTypeKeys,
    hours: p.hours
  });
  return {
    catalog() {
      const state = loadState();
      const from = officeNow().date;
      const days = brand.scheduling.bookingWindowDays;
      const busy = busyInRange(state, from, addDays(from, days));
      const next = {};
      for (const visit of visitTypes2) {
        const avail = buildAvailability({ visit, providers: providers2, busy, from, days });
        const day = avail.find((d) => d.slots.length > 0);
        next[visit.key] = day ? { date: day.date, t: day.slots[0].t, providerId: day.slots[0].p[0] } : null;
      }
      return {
        today: from,
        visitTypes: visitTypes2,
        providers: providers2.map(publicProvider2),
        plans: plans.map((p) => ({ id: p.id, name: p.name, network: p.network })),
        next
      };
    },
    availability(input) {
      const state = loadState();
      const visit = visitTypes2.find((v) => v.key === input.visitKey);
      if (!visit) throw new DemoStoreError("NOT_FOUND", "Visit type not found");
      let excludeBookingId;
      let durationMin;
      if (input.token) {
        const own = state.bookings.find((b) => b.token === input.token);
        excludeBookingId = own?.id;
        durationMin = own?.durationMin;
      }
      const from = officeNow().date;
      const days = brand.scheduling.bookingWindowDays;
      const busy = busyInRange(state, from, addDays(from, days), excludeBookingId);
      return buildAvailability({
        visit,
        providers: providers2,
        busy,
        from,
        days,
        providerId: input.providerId ?? null,
        durationMin
      });
    },
    createBooking(input) {
      const state = loadState();
      const visit = visitTypes2.find((v) => v.key === input.visitKey && v.active);
      if (!visit) throw new DemoStoreError("NOT_FOUND", "Visit type not found");
      const prov = providers2.find((p) => p.id === input.providerId);
      if (!prov) throw new DemoStoreError("NOT_FOUND", "Provider or visit not found");
      let insuranceName = null;
      let insurancePlanId = null;
      if (input.coverage === "insurance") {
        if (input.insurancePlanId) {
          const plan = plans.find((p) => p.id === input.insurancePlanId);
          if (!plan) throw new DemoStoreError("BAD_REQUEST", "Unknown insurance plan");
          insuranceName = plan.name;
          insurancePlanId = plan.id;
        } else {
          insuranceName = (input.insuranceOther ?? "").trim() || "Other plan";
        }
      }
      const busy = busyInRange(state, input.date, input.date);
      if (!isSlotFree({
        visit,
        provider: prov,
        busy,
        date: input.date,
        startMin: input.startMin,
        durationMin: visit.durationMin
      })) {
        throw new DemoStoreError("CONFLICT", "That time was just taken. Please pick another.");
      }
      const now = /* @__PURE__ */ new Date();
      const bookingId = state.nextBookingId++;
      const token2 = newBookingToken();
      const code2 = newBookingCode();
      const booking = {
        id: bookingId,
        token: token2,
        code: code2,
        visitTypeId: visit.id,
        providerId: input.providerId,
        date: input.date,
        startMin: input.startMin,
        durationMin: visit.durationMin,
        status: "requested",
        coverage: input.coverage,
        insurancePlanId,
        insuranceName,
        memberId: input.coverage === "insurance" ? input.memberId?.trim() || null : null,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        dob: input.dob,
        phone: input.phone.replace(/\D/g, ""),
        email: input.email.trim(),
        note: input.note?.trim() || null,
        health: input.health ?? null,
        formsDone: Boolean(input.health),
        createdAt: now,
        updatedAt: now
      };
      state.bookings.push(booking);
      state.events.push({
        id: state.nextEventId++,
        bookingId,
        kind: "requested",
        detail: "Request sent online",
        actor: "patient",
        createdAt: now
      });
      if (input.health) {
        state.events.push({
          id: state.nextEventId++,
          bookingId,
          kind: "forms",
          detail: "Health history done",
          actor: "patient",
          createdAt: now
        });
      }
      saveState(state);
      return { token: token2, code: code2 };
    },
    booking(token2) {
      const state = loadState();
      const b = state.bookings.find((x) => x.token === token2);
      if (!b) return null;
      const visit = visitTypes2.find((v) => v.id === b.visitTypeId) ?? null;
      const prov = providers2.find((p) => p.id === b.providerId) ?? null;
      const events = state.events.filter((e) => e.bookingId === b.id).slice().sort((a, c) => c.createdAt.getTime() - a.createdAt.getTime() || c.id - a.id);
      const { id: _id, ...booking } = b;
      return {
        booking,
        visit,
        provider: prov ? { id: prov.id, name: prov.name, shortName: prov.shortName, credential: prov.credential, role: prov.role } : null,
        events,
        today: officeNow()
      };
    },
    reschedule(input) {
      const state = loadState();
      const b = state.bookings.find((x) => x.token === input.token);
      if (!b) throw new DemoStoreError("NOT_FOUND", "Booking not found");
      if (b.status === "cancelled") throw new DemoStoreError("BAD_REQUEST", "This visit is cancelled.");
      if (isPastBooking(b)) throw new DemoStoreError("BAD_REQUEST", "This visit already happened.");
      const visit = visitTypes2.find((v) => v.id === b.visitTypeId);
      if (!visit) throw new DemoStoreError("NOT_FOUND", "Visit type not found");
      const prov = providers2.find((p) => p.id === input.providerId);
      if (!prov) throw new DemoStoreError("NOT_FOUND", "Provider or visit not found");
      const busy = busyInRange(state, input.date, input.date, b.id);
      if (!isSlotFree({
        visit,
        provider: prov,
        busy,
        date: input.date,
        startMin: input.startMin,
        durationMin: b.durationMin
      })) {
        throw new DemoStoreError("CONFLICT", "That time was just taken. Please pick another.");
      }
      const before = `${formatDayShort(b.date)} ${formatTime(b.startMin)}`;
      const after = `${formatDayShort(input.date)} ${formatTime(input.startMin)}`;
      b.date = input.date;
      b.startMin = input.startMin;
      b.providerId = input.providerId;
      b.status = "requested";
      b.updatedAt = /* @__PURE__ */ new Date();
      state.events.push({
        id: state.nextEventId++,
        bookingId: b.id,
        kind: "rescheduled",
        detail: `Moved from ${before} to ${after}`,
        actor: "patient",
        createdAt: /* @__PURE__ */ new Date()
      });
      saveState(state);
      return { ok: true };
    },
    cancel(token2) {
      const state = loadState();
      const b = state.bookings.find((x) => x.token === token2);
      if (!b) throw new DemoStoreError("NOT_FOUND", "Booking not found");
      if (b.status === "cancelled") return { ok: true };
      if (isPastBooking(b)) throw new DemoStoreError("BAD_REQUEST", "This visit already happened.");
      b.status = "cancelled";
      b.updatedAt = /* @__PURE__ */ new Date();
      state.events.push({
        id: state.nextEventId++,
        bookingId: b.id,
        kind: "cancelled",
        detail: "Cancelled by patient",
        actor: "patient",
        createdAt: /* @__PURE__ */ new Date()
      });
      saveState(state);
      return { ok: true };
    },
    saveForms(token2, health) {
      const state = loadState();
      const b = state.bookings.find((x) => x.token === token2);
      if (!b) throw new DemoStoreError("NOT_FOUND", "Booking not found");
      const wasDone = b.formsDone;
      b.health = health;
      b.formsDone = true;
      b.updatedAt = /* @__PURE__ */ new Date();
      state.events.push({
        id: state.nextEventId++,
        bookingId: b.id,
        kind: "forms",
        detail: wasDone ? "Health history updated" : "Health history done",
        actor: "patient",
        createdAt: /* @__PURE__ */ new Date()
      });
      saveState(state);
      return { ok: true };
    }
  };
}

// server/routers.ts
import { TRPCError as TRPCError4 } from "@trpc/server";
import { eq as eq4 } from "drizzle-orm";
import { z as z2 } from "zod";

// drizzle/schema.ts
import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar
} from "drizzle-orm/mysql-core";
var users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
});
var providers = mysqlTable("providers", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  /** Short name used on slots, e.g. "Dr. Okafor". */
  shortName: varchar("shortName", { length: 60 }).notNull(),
  credential: varchar("credential", { length: 40 }).notNull().default(""),
  role: varchar("role", { length: 120 }).notNull().default(""),
  visitTypeKeys: json("visitTypeKeys").$type().notNull(),
  hours: json("hours").$type().notNull(),
  /** Dates off, "YYYY-MM-DD". */
  timeOff: json("timeOff").$type().notNull(),
  sortOrder: int("sortOrder").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var visitTypes = mysqlTable("visit_types", {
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var insurancePlans = mysqlTable("insurance_plans", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  network: varchar("network", { length: 20 }).notNull().default("PPO"),
  sortOrder: int("sortOrder").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull()
});
var BOOKING_STATUSES = ["requested", "confirmed", "cancelled"];
var COVERAGE_KINDS = ["insurance", "membership", "self_pay"];
var bookings = mysqlTable(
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
    health: json("health").$type(),
    formsDone: boolean("formsDone").notNull().default(false),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
  },
  (t2) => [index("bookings_date_provider").on(t2.date, t2.providerId)]
);
var bookingEvents = mysqlTable(
  "booking_events",
  {
    id: int("id").autoincrement().primaryKey(),
    bookingId: int("bookingId").notNull(),
    /** requested | confirmed | moved | rescheduled | cancelled | forms */
    kind: varchar("kind", { length: 24 }).notNull(),
    detail: varchar("detail", { length: 255 }).notNull().default(""),
    actor: mysqlEnum("actor", ["patient", "office"]).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull()
  },
  (t2) => [index("booking_events_booking").on(t2.bookingId)]
);
var appMeta = mysqlTable("app_meta", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: varchar("value", { length: 255 }).notNull()
});

// server/_core/cookies.ts
function getSessionCookieOptions(_req) {
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}

// server/_core/systemRouter.ts
import { z } from "zod";

// server/_core/notification.ts
import { TRPCError } from "@trpc/server";

// server/_core/env.ts
var ENV = {
  get appId() {
    return process.env.MANUS_PROJECT_ID ?? "";
  },
  get cookieSecret() {
    return process.env.MANUS_JWT_SECRET ?? "";
  },
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  get oAuthServerUrl() {
    return process.env.MANUS_OAUTH_API_URL ?? "";
  },
  // Preserve the legacy hint when supplied; otherwise roles remain application data.
  get ownerOpenId() {
    return process.env.OWNER_OPEN_ID ?? "";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  get forgeApiUrl() {
    return process.env.MANUS_API_URL ?? "";
  },
  get forgeApiKey() {
    return process.env.MANUS_API_KEY ?? "";
  }
};

// server/_core/notification.ts
var TITLE_MAX_LENGTH = 1200;
var CONTENT_MAX_LENGTH = 2e4;
var trimValue = (value) => value.trim();
var isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
var buildEndpointUrl = (baseUrl) => {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(
    "webdevtoken.v1.WebDevService/SendNotification",
    normalizedBase
  ).toString();
};
var validatePayload = (input) => {
  if (!isNonEmptyString(input.title)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification title is required."
    });
  }
  if (!isNonEmptyString(input.content)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification content is required."
    });
  }
  const title = trimValue(input.title);
  const content = trimValue(input.content);
  if (title.length > TITLE_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification title must be at most ${TITLE_MAX_LENGTH} characters.`
    });
  }
  if (content.length > CONTENT_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification content must be at most ${CONTENT_MAX_LENGTH} characters.`
    });
  }
  return { title, content };
};
async function notifyOwner(payload) {
  const { title, content } = validatePayload(payload);
  if (!ENV.forgeApiUrl) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured."
    });
  }
  if (!ENV.forgeApiKey) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured."
    });
  }
  const endpoint = buildEndpointUrl(ENV.forgeApiUrl);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1"
      },
      body: JSON.stringify({ title, content })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        `[Notification] Failed to notify owner (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling notification service:", error);
    return false;
  }
}

// server/_core/trpc.ts
import { initTRPC, TRPCError as TRPCError2 } from "@trpc/server";
import superjson from "superjson";
var t = initTRPC.context().create({
  transformer: superjson
});
var router = t.router;
var publicProcedure = t.procedure;
var requireUser = t.middleware(async (opts) => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user
    }
  });
});
var protectedProcedure = t.procedure.use(requireUser);
var adminProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError2({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);

// server/_core/systemRouter.ts
var systemRouter = router({
  health: publicProcedure.input(
    z.object({
      timestamp: z.number().min(0, "timestamp cannot be negative")
    })
  ).query(() => ({
    ok: true
  })),
  notifyOwner: adminProcedure.input(
    z.object({
      title: z.string().min(1, "title is required"),
      content: z.string().min(1, "content is required")
    })
  ).mutation(async ({ input }) => {
    const delivered = await notifyOwner(input);
    return {
      success: delivered
    };
  })
});

// server/bookings.ts
import { TRPCError as TRPCError3 } from "@trpc/server";
import { and, asc, desc, eq as eq3, gte, inArray, lte, ne } from "drizzle-orm";

// server/db.ts
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
var _db = null;
async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}
async function upsertUser(user) {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }
  try {
    const values = {
      openId: user.openId
    };
    const updateSet = {};
    const textFields = ["name", "email", "loginMethod"];
    const assignNullable = (field) => {
      const value = user[field];
      if (value === void 0) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== void 0) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== void 0) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = /* @__PURE__ */ new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = /* @__PURE__ */ new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}
async function getUserByOpenId(openId) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return void 0;
  }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : void 0;
}

// server/seed.ts
import { eq as eq2, sql } from "drizzle-orm";
var SEED_VERSION = "v1";
async function ensureSeed() {
  const db = await getDb();
  if (!db) return;
  const done = await db.select().from(appMeta).where(eq2(appMeta.key, "seed"));
  if (done.length > 0) return;
  const count = async (t2) => Number((await db.select({ n: sql`count(*)` }).from(t2))[0]?.n ?? 0);
  const existing = (await Promise.all([providers, visitTypes, insurancePlans, bookings].map(count))).some((n) => n > 0);
  if (existing) {
    await db.insert(appMeta).values({ key: "seed", value: `${SEED_VERSION}-skipped` });
    return;
  }
  await db.insert(visitTypes).values(sampleVisitTypes);
  await db.insert(providers).values(sampleProviders.map((p) => ({ ...p, timeOff: [] })));
  await db.insert(insurancePlans).values(samplePlans.map((name, i) => ({ name, sortOrder: i + 1 })));
  const vts = await db.select().from(visitTypes);
  const provs = await db.select().from(providers);
  const plans = await db.select().from(insurancePlans);
  const today = officeNow().date;
  const busy = [];
  const healthFor = (s) => s.forms ? { conditions: s.conditions ?? [], none: (s.conditions ?? []).length === 0, medications: s.conditions?.includes("thinners") ? "Warfarin 5 mg" : "" } : null;
  let made = 0;
  for (const s of sampleBookings) {
    const vt = vts.find((v) => v.key === s.visit);
    if (!vt) continue;
    const date = workingDay(today, s.day);
    let placed = null;
    for (const p of provs.filter((p2) => p2.visitTypeKeys.includes(s.visit))) {
      const starts = freeStarts(p, date, vt.durationMin, busy, null);
      const t2 = starts.find((x) => x >= s.at) ?? starts[0];
      if (t2 !== void 0) {
        placed = { providerId: p.id, t: t2 };
        break;
      }
    }
    if (!placed) continue;
    busy.push({ providerId: placed.providerId, date, startMin: placed.t, durationMin: vt.durationMin });
    const plan = s.coverage === "insurance" && s.plan !== void 0 ? plans[s.plan] : void 0;
    const urgentToday = vt.sameDay && date <= today;
    const reqDate = urgentToday ? date : addDays(date <= today ? date : today, -(2 + made % 3));
    const reqMin = urgentToday ? Math.max(7 * 60 + 20, placed.t - 300) : REQUEST_TIMES[made % REQUEST_TIMES.length];
    const created = notAfterNow(officeMoment(reqDate, reqMin), 40);
    const after = (min, capAgo) => notAfterNow(new Date(created.getTime() + min * 6e4), capAgo);
    let confirmAt;
    if (urgentToday) {
      confirmAt = after(25, 15);
    } else {
      const confirmDate = workingDay(reqDate, 1);
      let confirmMin = 8 * 60 + 10 + made * 11 % 70;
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
      createdAt: created
    });
    const bookingId = Number(res.insertId);
    const events = [
      { bookingId, kind: "requested", detail: "Request sent online", actor: "patient", createdAt: created }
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

// server/bookings.ts
async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError3({ code: "INTERNAL_SERVER_ERROR", message: "Database is not available" });
  return db;
}
async function loadCatalog(db, includeInactive = false) {
  const [vts, provs, plans] = await Promise.all([
    db.select().from(visitTypes).orderBy(asc(visitTypes.sortOrder), asc(visitTypes.id)),
    db.select().from(providers).orderBy(asc(providers.sortOrder), asc(providers.id)),
    db.select().from(insurancePlans).orderBy(asc(insurancePlans.sortOrder), asc(insurancePlans.id))
  ]);
  if (includeInactive) return { visitTypes: vts, providers: provs, plans };
  return {
    visitTypes: vts.filter((v) => v.active),
    providers: provs.filter((p) => p.active),
    plans: plans.filter((p) => p.active)
  };
}
async function loadBusy(db, from, to, excludeId) {
  const rows = await db.select({
    id: bookings.id,
    providerId: bookings.providerId,
    date: bookings.date,
    startMin: bookings.startMin,
    durationMin: bookings.durationMin
  }).from(bookings).where(and(gte(bookings.date, from), lte(bookings.date, to), ne(bookings.status, "cancelled")));
  return rows.filter((r) => r.id !== excludeId);
}
async function availability(db, opts) {
  const { visitTypes: vts, providers: provs } = await loadCatalog(db, false);
  const visit = vts.find((v) => v.key === opts.visitKey);
  if (!visit) throw new TRPCError3({ code: "NOT_FOUND", message: "Visit type not found" });
  const from = officeNow().date;
  const days = brand.scheduling.bookingWindowDays;
  const busy = await loadBusy(db, from, addDays(from, days), opts.excludeBookingId);
  return buildAvailability({
    visit,
    providers: provs,
    busy,
    from,
    days,
    providerId: opts.providerId ?? null,
    durationMin: opts.durationMin,
    earliest: opts.office ? officeNow() : void 0
  });
}
async function nextOpenings(db) {
  const { visitTypes: vts, providers: provs } = await loadCatalog(db, false);
  const from = officeNow().date;
  const days = brand.scheduling.bookingWindowDays;
  const busy = await loadBusy(db, from, addDays(from, days));
  const out = {};
  for (const visit of vts) {
    const avail = buildAvailability({ visit, providers: provs, busy, from, days });
    const day = avail.find((d) => d.slots.length > 0);
    out[visit.key] = day ? { date: day.date, t: day.slots[0].t, providerId: day.slots[0].p[0] } : null;
  }
  return out;
}
async function addEvent(db, bookingId, kind, detail, actor) {
  await db.insert(bookingEvents).values({ bookingId, kind, detail: detail.slice(0, 255), actor });
}
async function safeNotify(title, content) {
  try {
    await notifyOwner({ title: title.slice(0, 1200), content: content.slice(0, 2e4) });
  } catch (error) {
    console.warn("[Notify] Owner notification failed", error instanceof Error ? error.message : error);
  }
}
async function withSlotLock(db, args, write) {
  return db.transaction(async (tx) => {
    const [prov] = await tx.select().from(providers).where(eq3(providers.id, args.providerId)).for("update");
    const [visit] = await tx.select().from(visitTypes).where(eq3(visitTypes.key, args.visitKey));
    if (!prov || !visit) throw new TRPCError3({ code: "NOT_FOUND", message: "Provider or visit not found" });
    const busy = await loadBusy(tx, args.date, args.date, args.excludeId);
    const ok = isSlotFree({
      visit,
      provider: prov,
      busy,
      date: args.date,
      startMin: args.startMin,
      durationMin: args.durationMin,
      earliest: args.office ? officeNow() : void 0
    });
    if (!ok) throw new TRPCError3({ code: "CONFLICT", message: "That time was just taken. Please pick another." });
    return write(tx);
  });
}
async function lockOpenBooking(tx, id) {
  const [cur] = await tx.select().from(bookings).where(eq3(bookings.id, id)).for("update");
  if (!cur) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  if (cur.status === "cancelled") throw new TRPCError3({ code: "BAD_REQUEST", message: "This visit is cancelled." });
  return cur;
}
async function createBooking(db, input) {
  const [visit] = await db.select().from(visitTypes).where(eq3(visitTypes.key, input.visitKey));
  if (!visit || !visit.active) throw new TRPCError3({ code: "NOT_FOUND", message: "Visit type not found" });
  let insuranceName = null;
  let insurancePlanId = null;
  if (input.coverage === "insurance") {
    if (input.insurancePlanId) {
      const [plan] = await db.select().from(insurancePlans).where(eq3(insurancePlans.id, input.insurancePlanId));
      if (!plan) throw new TRPCError3({ code: "BAD_REQUEST", message: "Unknown insurance plan" });
      insuranceName = plan.name;
      insurancePlanId = plan.id;
    } else {
      insuranceName = (input.insuranceOther ?? "").trim() || "Other plan";
    }
  }
  const token2 = newBookingToken();
  const code2 = newBookingCode();
  const id = await withSlotLock(
    db,
    { providerId: input.providerId, date: input.date, startMin: input.startMin, durationMin: visit.durationMin, visitKey: visit.key },
    async (tx) => {
      const [res] = await tx.insert(bookings).values({
        token: token2,
        code: code2,
        visitTypeId: visit.id,
        providerId: input.providerId,
        date: input.date,
        startMin: input.startMin,
        durationMin: visit.durationMin,
        status: "requested",
        coverage: input.coverage,
        insurancePlanId,
        insuranceName,
        memberId: input.coverage === "insurance" ? input.memberId?.trim() || null : null,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        dob: input.dob,
        phone: input.phone.replace(/\D/g, ""),
        email: input.email.trim(),
        note: input.note?.trim() || null,
        health: input.health ?? null,
        formsDone: Boolean(input.health)
      });
      const bookingId = Number(res.insertId);
      await tx.insert(bookingEvents).values({ bookingId, kind: "requested", detail: "Request sent online", actor: "patient" });
      if (input.health) {
        await tx.insert(bookingEvents).values({ bookingId, kind: "forms", detail: "Health history done", actor: "patient" });
      }
      return bookingId;
    }
  );
  const [prov] = await db.select().from(providers).where(eq3(providers.id, input.providerId));
  const coverageText = input.coverage === "insurance" ? insuranceName : input.coverage === "membership" ? brand.membership.name : "Pay per visit";
  await safeNotify(
    `New booking request ${code2}: ${visit.name}`,
    [
      `${visit.name} \xB7 ${formatDayShort(input.date)} at ${formatTime(input.startMin)} with ${prov?.name ?? "provider"}`,
      `Patient: ${input.firstName} ${input.lastName} \xB7 ${formatPhone(input.phone)} \xB7 ${input.email}`,
      `Coverage: ${coverageText}`,
      `Health forms: ${input.health ? "done" : "not yet"}`,
      input.note ? `Note: ${input.note}` : "",
      "Confirm it in /admin."
    ].filter(Boolean).join("\n")
  );
  return { id, token: token2, code: code2 };
}
async function bookingByToken(db, token2) {
  const [b] = await db.select().from(bookings).where(eq3(bookings.token, token2));
  return b ?? null;
}
async function bookingDetail(db, b) {
  const [[visit], [prov], events] = await Promise.all([
    db.select().from(visitTypes).where(eq3(visitTypes.id, b.visitTypeId)),
    db.select().from(providers).where(eq3(providers.id, b.providerId)),
    db.select().from(bookingEvents).where(eq3(bookingEvents.bookingId, b.id)).orderBy(desc(bookingEvents.createdAt), desc(bookingEvents.id))
  ]);
  return {
    booking: b,
    visit: visit ?? null,
    provider: prov ? { id: prov.id, name: prov.name, shortName: prov.shortName, credential: prov.credential, role: prov.role } : null,
    events
  };
}
function isPast(b) {
  const now = officeNow();
  return b.date < now.date || b.date === now.date && b.startMin < now.minutes;
}
async function patientReschedule(db, token2, slot) {
  const b = await bookingByToken(db, token2);
  if (!b) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status === "cancelled") throw new TRPCError3({ code: "BAD_REQUEST", message: "This visit is cancelled." });
  if (isPast(b)) throw new TRPCError3({ code: "BAD_REQUEST", message: "This visit already happened." });
  const [visit] = await db.select().from(visitTypes).where(eq3(visitTypes.id, b.visitTypeId));
  if (!visit) throw new TRPCError3({ code: "NOT_FOUND", message: "Visit type not found" });
  const before = `${formatDayShort(b.date)} ${formatTime(b.startMin)}`;
  const after = `${formatDayShort(slot.date)} ${formatTime(slot.startMin)}`;
  await withSlotLock(
    db,
    { ...slot, durationMin: b.durationMin, visitKey: visit.key, excludeId: b.id },
    async (tx) => {
      await lockOpenBooking(tx, b.id);
      await tx.update(bookings).set({ ...slot, status: "requested" }).where(eq3(bookings.id, b.id));
      await addEvent(tx, b.id, "rescheduled", `Moved from ${before} to ${after}`, "patient");
    }
  );
  await safeNotify(
    `Reschedule ${b.code}: ${b.firstName} ${b.lastName}`,
    `${visit.name} moved from ${before} to ${after}. Please confirm the new time in /admin.
Phone: ${formatPhone(b.phone)}`
  );
}
async function patientCancel(db, token2) {
  const b = await bookingByToken(db, token2);
  if (!b) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status === "cancelled") return;
  if (isPast(b)) throw new TRPCError3({ code: "BAD_REQUEST", message: "This visit already happened." });
  const changed = await db.transaction(async (tx) => {
    const [cur] = await tx.select().from(bookings).where(eq3(bookings.id, b.id)).for("update");
    if (!cur || cur.status === "cancelled") return false;
    await tx.update(bookings).set({ status: "cancelled" }).where(eq3(bookings.id, b.id));
    await addEvent(tx, b.id, "cancelled", "Cancelled by patient", "patient");
    return true;
  });
  if (!changed) return;
  await safeNotify(
    `Cancelled ${b.code}: ${b.firstName} ${b.lastName}`,
    `${formatDayShort(b.date)} at ${formatTime(b.startMin)} is free again.
Phone: ${formatPhone(b.phone)}`
  );
}
async function patientSaveForms(db, token2, health) {
  const b = await bookingByToken(db, token2);
  if (!b) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  await db.update(bookings).set({ health, formsDone: true }).where(eq3(bookings.id, b.id));
  await addEvent(db, b.id, "forms", b.formsDone ? "Health history updated" : "Health history done", "patient");
}
async function officeDay(db, date) {
  const { providers: provs, visitTypes: vts } = await loadCatalog(db, true);
  const rows = await db.select().from(bookings).where(eq3(bookings.date, date)).orderBy(asc(bookings.startMin));
  return {
    date,
    providers: provs.filter((p) => p.active || rows.some((r) => r.providerId === p.id)),
    visitTypes: vts,
    bookings: rows
  };
}
async function officeRequests(db) {
  const today = officeNow().date;
  return db.select().from(bookings).where(and(eq3(bookings.status, "requested"), gte(bookings.date, today))).orderBy(asc(bookings.date), asc(bookings.startMin));
}
async function officeCounts(db, from, days) {
  const to = addDays(from, days - 1);
  const rows = await db.select({ date: bookings.date, status: bookings.status }).from(bookings).where(and(gte(bookings.date, from), lte(bookings.date, to), inArray(bookings.status, ["requested", "confirmed"])));
  const out = {};
  for (const r of rows) {
    out[r.date] ??= { requested: 0, confirmed: 0 };
    out[r.date][r.status]++;
  }
  return out;
}
async function officeConfirm(db, id) {
  const [b] = await db.select().from(bookings).where(eq3(bookings.id, id));
  if (!b) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status !== "requested") return b;
  await db.transaction(async (tx) => {
    const [cur] = await tx.select().from(bookings).where(eq3(bookings.id, id)).for("update");
    if (!cur || cur.status !== "requested") return;
    await tx.update(bookings).set({ status: "confirmed" }).where(eq3(bookings.id, id));
    await addEvent(tx, id, "confirmed", "Confirmed by the front desk", "office");
  });
}
async function officeCancel(db, id) {
  const [b] = await db.select().from(bookings).where(eq3(bookings.id, id));
  if (!b) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status === "cancelled") return;
  await db.transaction(async (tx) => {
    const [cur] = await tx.select().from(bookings).where(eq3(bookings.id, id)).for("update");
    if (!cur || cur.status === "cancelled") return;
    await tx.update(bookings).set({ status: "cancelled" }).where(eq3(bookings.id, id));
    await addEvent(tx, id, "cancelled", "Cancelled by the office", "office");
  });
}
async function officeMove(db, id, slot) {
  const [b] = await db.select().from(bookings).where(eq3(bookings.id, id));
  if (!b) throw new TRPCError3({ code: "NOT_FOUND", message: "Booking not found" });
  const [visit] = await db.select().from(visitTypes).where(eq3(visitTypes.id, b.visitTypeId));
  if (!visit) throw new TRPCError3({ code: "NOT_FOUND", message: "Visit type not found" });
  const [prov] = await db.select().from(providers).where(eq3(providers.id, slot.providerId));
  const before = `${formatDayShort(b.date)} ${formatTime(b.startMin)}`;
  const after = `${formatDayShort(slot.date)} ${formatTime(slot.startMin)}`;
  await withSlotLock(
    db,
    { ...slot, durationMin: b.durationMin, visitKey: visit.key, excludeId: b.id, office: true },
    async (tx) => {
      await lockOpenBooking(tx, id);
      await tx.update(bookings).set({ ...slot, status: "confirmed" }).where(eq3(bookings.id, id));
      await addEvent(tx, id, "moved", `Moved by the office from ${before} to ${after}${prov ? ` with ${prov.shortName}` : ""}`, "office");
    }
  );
}

// server/routers.ts
var _serverDemoStore = null;
function getServerDemoStore() {
  _serverDemoStore ??= createDemoStore();
  return _serverDemoStore;
}
function markDemoHeader(ctx) {
  if (ctx.res && typeof ctx.res.setHeader === "function") {
    ctx.res.setHeader("x-brightwater-demo", "1");
  }
}
function mapDemoError(err) {
  if (err instanceof DemoStoreError) {
    throw new TRPCError4({ code: err.code, message: err.message });
  }
  throw err;
}
var dateStr = z2.string().regex(/^\d{4}-\d{2}-\d{2}$/);
var minute = z2.number().int().min(0).max(24 * 60);
var slotInput = z2.object({ date: dateStr, startMin: minute, providerId: z2.number().int().positive() });
var healthInput = z2.object({
  conditions: z2.array(z2.string().max(40)).max(20),
  none: z2.boolean(),
  medications: z2.string().max(500)
});
var hoursInput = z2.array(z2.tuple([minute, minute]).nullable()).length(7);
var publicProvider = (p) => ({
  id: p.id,
  name: p.name,
  shortName: p.shortName,
  credential: p.credential,
  role: p.role,
  visitTypeKeys: p.visitTypeKeys,
  hours: p.hours
});
var publicRouter = router({
  catalog: publicProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      return getServerDemoStore().catalog();
    }
    const cat = await loadCatalog(db);
    return {
      today: officeNow().date,
      visitTypes: cat.visitTypes,
      providers: cat.providers.map(publicProvider),
      plans: cat.plans.map((p) => ({ id: p.id, name: p.name, network: p.network })),
      next: await nextOpenings(db)
    };
  }),
  availability: publicProcedure.input(z2.object({ visitKey: z2.string().max(40), providerId: z2.number().int().nullable().optional(), token: z2.string().max(32).optional() })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      try {
        return getServerDemoStore().availability({
          visitKey: input.visitKey,
          providerId: input.providerId ?? null,
          token: input.token
        });
      } catch (err) {
        mapDemoError(err);
      }
    }
    let excludeBookingId;
    let durationMin;
    if (input.token) {
      const own = await bookingByToken(db, input.token);
      excludeBookingId = own?.id;
      durationMin = own?.durationMin;
    }
    return availability(db, { visitKey: input.visitKey, providerId: input.providerId ?? null, excludeBookingId, durationMin });
  }),
  createBooking: publicProcedure.input(
    z2.object({
      visitKey: z2.string().max(40),
      providerId: z2.number().int().positive(),
      date: dateStr,
      startMin: minute,
      coverage: z2.enum(["insurance", "membership", "self_pay"]),
      insurancePlanId: z2.number().int().nullable().optional(),
      insuranceOther: z2.string().max(120).nullable().optional(),
      memberId: z2.string().max(64).nullable().optional(),
      firstName: z2.string().trim().min(1).max(80),
      lastName: z2.string().trim().min(1).max(80),
      dob: dateStr,
      phone: z2.string().trim().min(10).max(32),
      email: z2.string().trim().email().max(320),
      note: z2.string().max(1e3).nullable().optional(),
      health: healthInput.nullable().optional()
    })
  ).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      try {
        return getServerDemoStore().createBooking(input);
      } catch (err) {
        mapDemoError(err);
      }
    }
    const r = await createBooking(db, input);
    return { token: r.token, code: r.code };
  }),
  booking: publicProcedure.input(z2.object({ token: z2.string().min(8).max(32) })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      return getServerDemoStore().booking(input.token);
    }
    const b = await bookingByToken(db, input.token);
    if (!b) return null;
    const d = await bookingDetail(db, b);
    const { id: _id, ...booking } = d.booking;
    return { ...d, booking, today: officeNow() };
  }),
  reschedule: publicProcedure.input(z2.object({ token: z2.string().min(8).max(32) }).merge(slotInput)).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      try {
        return getServerDemoStore().reschedule(input);
      } catch (err) {
        mapDemoError(err);
      }
    }
    const { token: token2, ...slot } = input;
    await patientReschedule(db, token2, slot);
    return { ok: true };
  }),
  cancel: publicProcedure.input(z2.object({ token: z2.string().min(8).max(32) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      try {
        return getServerDemoStore().cancel(input.token);
      } catch (err) {
        mapDemoError(err);
      }
    }
    await patientCancel(db, input.token);
    return { ok: true };
  }),
  saveForms: publicProcedure.input(z2.object({ token: z2.string().min(8).max(32), health: healthInput })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) {
      markDemoHeader(ctx);
      try {
        return getServerDemoStore().saveForms(input.token, input.health);
      } catch (err) {
        mapDemoError(err);
      }
    }
    await patientSaveForms(db, input.token, input.health);
    return { ok: true };
  })
});
var adminRouter = router({
  day: adminProcedure.input(z2.object({ date: dateStr })).query(async ({ input }) => {
    const db = await requireDb();
    const day = await officeDay(db, input.date);
    const counts = await officeCounts(db, addDays(officeNow().date, -3), 14);
    return { ...day, counts, today: officeNow().date };
  }),
  requests: adminProcedure.query(async () => {
    const db = await requireDb();
    const [rows, cat] = await Promise.all([officeRequests(db), loadCatalog(db, true)]);
    return { bookings: rows, providers: cat.providers, visitTypes: cat.visitTypes };
  }),
  booking: adminProcedure.input(z2.object({ id: z2.number().int() })).query(async ({ input }) => {
    const db = await requireDb();
    const [b] = await db.select().from(bookings).where(eq4(bookings.id, input.id));
    if (!b) throw new TRPCError4({ code: "NOT_FOUND", message: "Booking not found" });
    return bookingDetail(db, b);
  }),
  availability: adminProcedure.input(z2.object({ id: z2.number().int(), providerId: z2.number().int().nullable().optional() })).query(async ({ input }) => {
    const db = await requireDb();
    const [b] = await db.select().from(bookings).where(eq4(bookings.id, input.id));
    if (!b) throw new TRPCError4({ code: "NOT_FOUND", message: "Booking not found" });
    const [vt] = await db.select().from(visitTypes).where(eq4(visitTypes.id, b.visitTypeId));
    if (!vt) throw new TRPCError4({ code: "NOT_FOUND", message: "Visit type not found" });
    return availability(db, {
      visitKey: vt.key,
      providerId: input.providerId ?? null,
      excludeBookingId: b.id,
      office: true,
      durationMin: b.durationMin
    });
  }),
  confirm: adminProcedure.input(z2.object({ id: z2.number().int() })).mutation(async ({ input }) => {
    await officeConfirm(await requireDb(), input.id);
    return { ok: true };
  }),
  cancel: adminProcedure.input(z2.object({ id: z2.number().int() })).mutation(async ({ input }) => {
    await officeCancel(await requireDb(), input.id);
    return { ok: true };
  }),
  move: adminProcedure.input(z2.object({ id: z2.number().int() }).merge(slotInput)).mutation(async ({ input }) => {
    const { id, ...slot } = input;
    await officeMove(await requireDb(), id, slot);
    return { ok: true };
  }),
  setup: adminProcedure.query(async () => {
    const db = await requireDb();
    return loadCatalog(db, true);
  }),
  saveProvider: adminProcedure.input(
    z2.object({
      id: z2.number().int().optional(),
      name: z2.string().trim().min(1).max(120),
      shortName: z2.string().trim().min(1).max(60),
      credential: z2.string().trim().max(40),
      role: z2.string().trim().max(120),
      visitTypeKeys: z2.array(z2.string().max(40)).max(30),
      hours: hoursInput,
      timeOff: z2.array(dateStr).max(200),
      active: z2.boolean()
    })
  ).mutation(async ({ input }) => {
    const db = await requireDb();
    const { id, ...values } = input;
    for (const h2 of values.hours) {
      if (h2 && h2[1] <= h2[0]) throw new TRPCError4({ code: "BAD_REQUEST", message: "End time must be after start time." });
    }
    if (id) await db.update(providers).set(values).where(eq4(providers.id, id));
    else await db.insert(providers).values({ ...values, sortOrder: 99 });
    return { ok: true };
  }),
  saveVisitType: adminProcedure.input(
    z2.object({
      id: z2.number().int().optional(),
      name: z2.string().trim().min(1).max(80),
      summary: z2.string().trim().max(160),
      durationMin: z2.number().int().min(15).max(240),
      selfPayCents: z2.number().int().min(0).max(1e7),
      sameDay: z2.boolean(),
      active: z2.boolean()
    })
  ).mutation(async ({ input }) => {
    const db = await requireDb();
    const { id, ...values } = input;
    if (id) {
      await db.update(visitTypes).set(values).where(eq4(visitTypes.id, id));
    } else {
      const base = values.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "visit";
      await db.insert(visitTypes).values({ ...values, key: `${base}-${Date.now().toString(36).slice(-4)}`, sortOrder: 99 });
    }
    return { ok: true };
  }),
  savePlan: adminProcedure.input(z2.object({ id: z2.number().int().optional(), name: z2.string().trim().min(1).max(120), active: z2.boolean() })).mutation(async ({ input }) => {
    const db = await requireDb();
    const { id, ...values } = input;
    if (id) await db.update(insurancePlans).set(values).where(eq4(insurancePlans.id, id));
    else await db.insert(insurancePlans).values({ ...values, sortOrder: 99 });
    return { ok: true };
  }),
  deletePlan: adminProcedure.input(z2.object({ id: z2.number().int() })).mutation(async ({ input }) => {
    const db = await requireDb();
    await db.delete(insurancePlans).where(eq4(insurancePlans.id, input.id));
    return { ok: true };
  })
});
var appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(async (opts) => {
      if (!await getDb()) markDemoHeader(opts.ctx);
      return opts.ctx.user;
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true };
    })
  }),
  public: publicRouter,
  admin: adminRouter
});

// shared/_core/errors.ts
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "HttpError";
  }
};
var ForbiddenError = (msg) => new HttpError(403, msg);

// server/_core/sdk.ts
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
var isNonEmptyString2 = (value) => typeof value === "string" && value.length > 0;
var EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
var GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
var GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
var OAuthService = class {
  constructor(client) {
    this.client = client;
    console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
    if (!ENV.oAuthServerUrl) {
      console.error(
        "[OAuth] ERROR: MANUS_OAUTH_API_URL is not configured! Set MANUS_OAUTH_API_URL environment variable."
      );
    }
  }
  decodeState(state) {
    return decodeOAuthState(state).redirectUri;
  }
  async getTokenByCode(code2, state) {
    const payload = {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code: code2,
      redirectUri: this.decodeState(state)
    };
    const { data } = await this.client.post(
      EXCHANGE_TOKEN_PATH,
      payload
    );
    return data;
  }
  async getUserInfoByToken(token2) {
    const { data } = await this.client.post(
      GET_USER_INFO_PATH,
      {
        accessToken: token2.accessToken
      }
    );
    return data;
  }
};
var createOAuthHttpClient = () => axios.create({
  baseURL: ENV.oAuthServerUrl,
  timeout: AXIOS_TIMEOUT_MS
});
var SDKServer = class {
  client;
  oauthService;
  constructor(client = createOAuthHttpClient()) {
    this.client = client;
    this.oauthService = new OAuthService(this.client);
  }
  deriveLoginMethod(platforms, fallback) {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set(
      platforms.filter((p) => typeof p === "string")
    );
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }
  /**
   * Exchange OAuth authorization code for access token
   * @example
   * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
   */
  async exchangeCodeForToken(code2, state) {
    return this.oauthService.getTokenByCode(code2, state);
  }
  /**
   * Get user information using access token
   * @example
   * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
   */
  async getUserInfo(accessToken) {
    const data = await this.oauthService.getUserInfoByToken({
      accessToken
    });
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  parseCookies(cookieHeader) {
    if (!cookieHeader) {
      return /* @__PURE__ */ new Map();
    }
    const parsed = parseCookieHeader(cookieHeader);
    return new Map(Object.entries(parsed));
  }
  getSessionSecret() {
    const secret = ENV.cookieSecret;
    if (!secret) throw new Error("MANUS_JWT_SECRET is unavailable");
    return new TextEncoder().encode(secret);
  }
  /**
   * Create a session token for a Manus user openId
   * @example
   * const sessionToken = await sdk.createSessionToken(userInfo.openId);
   */
  async createSessionToken(openId, options = {}) {
    return this.signSession(
      {
        openId,
        appId: ENV.appId,
        name: options.name || ""
      },
      options
    );
  }
  async signSession(payload, options = {}) {
    const issuedAt = Date.now();
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1e3);
    const secretKey = this.getSessionSecret();
    return new SignJWT({
      openId: payload.openId,
      appId: payload.appId,
      name: payload.name
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setExpirationTime(expirationSeconds).sign(secretKey);
  }
  async verifySession(cookieValue) {
    if (!cookieValue) {
      console.warn("[Auth] Missing session cookie");
      return null;
    }
    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"]
      });
      const { openId, appId, name } = payload;
      if (!isNonEmptyString2(openId) || (!isNonEmptyString2(appId) || appId !== ENV.appId) || typeof name !== "string") {
        console.warn("[Auth] Session payload missing required fields");
        return null;
      }
      return {
        openId,
        appId,
        name
      };
    } catch (error) {
      console.warn("[Auth] Session verification failed", String(error));
      return null;
    }
  }
  async getUserInfoWithJwt(jwtToken) {
    const payload = {
      jwtToken,
      projectId: ENV.appId
    };
    const { data } = await this.client.post(
      GET_USER_INFO_WITH_JWT_PATH,
      payload
    );
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  async authenticateRequest(req) {
    const cookies = this.parseCookies(req.headers.cookie);
    let sessionToken = cookies.get(COOKIE_NAME);
    if (!sessionToken && req.path.startsWith("/api/scheduled/")) {
      const ticket = cookies.get("app_session_id");
      const identity = await this.verifySession(ticket);
      if (identity?.openId.startsWith(CRON_OPEN_ID_PREFIX)) sessionToken = ticket;
    }
    if (!sessionToken) {
      const authHeader = req.headers.authorization;
      if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        sessionToken = authHeader.slice(7);
      }
    }
    const session = await this.verifySession(sessionToken);
    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }
    if (session.openId.startsWith(CRON_OPEN_ID_PREFIX)) {
      const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
      const taskUid = userInfo.taskUid ?? null;
      if (!taskUid) {
        throw ForbiddenError("Cron session missing task_uid");
      }
      return buildCronUser(userInfo);
    }
    const sessionUserId = session.openId;
    const signedInAt = /* @__PURE__ */ new Date();
    let user = await getUserByOpenId(sessionUserId);
    if (!user) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
        await upsertUser({
          openId: userInfo.openId,
          name: userInfo.name || null,
          email: userInfo.email ?? null,
          loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
          lastSignedIn: signedInAt
        });
        user = await getUserByOpenId(userInfo.openId);
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }
    if (!user) {
      throw ForbiddenError("User not found");
    }
    await upsertUser({
      openId: user.openId,
      lastSignedIn: signedInAt
    });
    return user;
  }
};
var CRON_OPEN_ID_PREFIX = "cron_";
function buildCronUser(userInfo) {
  const now = /* @__PURE__ */ new Date();
  return {
    id: -1,
    openId: userInfo.openId,
    name: userInfo.name || "Manus Scheduled Task",
    email: null,
    loginMethod: null,
    role: "user",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
    taskUid: userInfo.taskUid ?? void 0,
    isCron: true
  };
}
var sdk = new SDKServer();

// server/_core/context.ts
async function createContext(opts) {
  let user = null;
  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    user = null;
  }
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}

// server/_core/oauth.ts
import { parse as parseCookieHeader2 } from "cookie";
function getQueryParam(req, key) {
  const value = req.query[key];
  return typeof value === "string" ? value : void 0;
}
function registerOAuthRoutes(app) {
  app.get("/api/oauth/callback", async (req, res) => {
    const code2 = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    if (!code2 || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }
    const { nonce } = decodeOAuthState(state);
    const expectedNonce = parseCookieHeader2(req.headers.cookie ?? "")[OAUTH_STATE_COOKIE];
    if (!nonce || nonce !== expectedNonce) {
      res.status(403).json({ error: "invalid oauth state" });
      return;
    }
    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/", secure: true, sameSite: "none" });
    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code2, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }
      await upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: /* @__PURE__ */ new Date()
      });
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error instanceof Error ? error.message : "unknown error");
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}

// server/_core/publicConfig.ts
function publicPlatformConfig(env = process.env) {
  return {
    projectId: env.MANUS_PROJECT_ID ?? "",
    oauthPortalUrl: env.MANUS_OAUTH_PORTAL_URL ?? "",
    apiUrl: env.MANUS_API_URL ?? "",
    apiBrowserKey: env.MANUS_API_BROWSER_KEY ?? ""
  };
}
function publicPlatformScript(env = process.env) {
  const json2 = JSON.stringify(publicPlatformConfig(env)).replaceAll("<", "\\u003c");
  return `window.__MANUS_CONFIG__=${json2};`;
}

// server/_core/app.ts
function createApiApp() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext
    })
  );
  return app;
}

// server/_core/vite.ts
import express2 from "express";
import fs2 from "fs";
import { nanoid } from "nanoid";
import path2 from "path";
import { createServer as createViteServer } from "vite";

// vite.config.ts
import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
var PROJECT_ROOT = import.meta.dirname;
var LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
var MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024;
var TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6);
function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}
function trimLogFile(logPath, maxSize) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }
    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines = [];
    let keptBytes = 0;
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}
`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }
    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
  }
}
function writeToLogFile(source, entries) {
  if (entries.length === 0) return;
  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);
  const lines = entries.map((entry) => {
    const ts = (/* @__PURE__ */ new Date()).toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });
  fs.appendFileSync(logPath, `${lines.join("\n")}
`, "utf-8");
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}
function vitePluginManusDebugCollector() {
  return {
    name: "manus-debug-collector",
    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js"
            },
            injectTo: "head"
          }
        ]
      };
    },
    configureServer(server) {
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }
        const handlePayload = (payload) => {
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };
        const reqBody = req.body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }
        let body = "";
        req.on("data", (chunk) => {
          body += chunk.toString();
        });
        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    }
  };
}
function vitePluginPublicPlatformConfig() {
  return {
    name: "manus-public-platform-config",
    configureServer(server) {
      server.middlewares.use("/api/platform/config.js", (_req, res) => {
        res.setHeader("Content-Type", "application/javascript");
        res.setHeader("Cache-Control", "no-store");
        res.end(publicPlatformScript());
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "api/platform/config.js", source: publicPlatformScript() });
    }
  };
}
function vitePluginBrandHtml() {
  const esc = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const family = (f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700;800`;
  const values = {
    BRAND_LANG: brand.locale.split("-")[0],
    BRAND_SEO_TITLE: brand.seo.title,
    BRAND_SEO_DESCRIPTION: brand.seo.description,
    BRAND_PAPER: brand.theme.colors.paper,
    BRAND_FONTS_URL: `https://fonts.googleapis.com/css2?${family(brand.theme.fonts.headline)}&${family(brand.theme.fonts.body)}&display=swap`
  };
  return {
    name: "brand-html",
    transformIndexHtml(html) {
      return html.replace(/%(BRAND_[A-Z_]+)%/g, (m, key) => key in values ? esc(values[key]) : m);
    }
  };
}
var plugins = [vitePluginBrandHtml(), vitePluginPublicPlatformConfig(), react(), tailwindcss(), jsxLocPlugin(), vitePluginManusDebugCollector()];
var vite_config_default = defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1"
    ],
    fs: {
      strict: true,
      // Setting deny replaces Vite's defaults, so they are repeated here first. Then dotfiles, and the
      // browser debug logs: they can hold request data of the people testing the Preview.
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.*", "**/.manus-logs/**"]
    }
  }
});

// server/_core/vite.ts
async function setupVite(app, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    // Keep the file-serving limits of vite.config.ts; only the options above differ here.
    server: { ...vite_config_default.server, ...serverOptions },
    appType: "custom"
  });
  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );
      let template = await fs2.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app) {
  const distPath = process.env.NODE_ENV === "development" ? path2.resolve(import.meta.dirname, "../..", "dist", "public") : path2.resolve(import.meta.dirname, "public");
  if (!fs2.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app.use(express2.static(distPath));
  app.get("/404", (_req, res) => {
    res.status(404).sendFile(path2.resolve(distPath, "index.html"));
  });
  app.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/startup.ts
import path3 from "node:path";
import { migrate } from "drizzle-orm/mysql2/migrator";
async function prepareDatabase() {
  const db = await getDb();
  if (!db) {
    console.warn("[Startup] No database configured; skipping migrations and seed.");
    return;
  }
  try {
    await migrate(db, { migrationsFolder: path3.resolve(process.cwd(), "drizzle") });
  } catch (error) {
    console.error("[Startup] Migration failed:", error instanceof Error ? error.message : error);
    return;
  }
  try {
    await ensureSeed();
  } catch (error) {
    console.error("[Startup] Seed failed:", error instanceof Error ? error.message : error);
  }
}

// server/_core/index.ts
async function startServer() {
  const app = createApiApp();
  const server = createServer(app);
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  await prepareDatabase();
  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", (error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}
startServer().catch((error) => {
  console.error(error);
  process.exit(1);
});
