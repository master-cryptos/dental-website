import { brand } from "./brand.config";

/** Dates travel as "YYYY-MM-DD" in office time; times as minutes after midnight. */

const pad = (n: number) => String(n).padStart(2, "0");

function parseDay(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toDay(d: Date) {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(date: string, n: number) {
  const d = parseDay(date);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
}

export function weekdayOf(date: string) {
  return parseDay(date).getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export function diffDays(a: string, b: string) {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);
}

/** Current date and minute in the office time zone. */
export function officeNow(timeZone: string = brand.timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  const hour = Number(get("hour")) % 24;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + Number(get("minute")),
  };
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const weekdayShort = (wd: number) => WEEKDAY_SHORT[wd];
export const weekdayLong = (wd: number) => WEEKDAY_LONG[wd];

/** "Thu, 11/19" */
export function formatDayShort(date: string) {
  const d = parseDay(date);
  return `${WEEKDAY_SHORT[d.getUTCDay()]}, ${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/** "11/19" */
export function formatMonthDay(date: string) {
  const d = parseDay(date);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/** "Thursday, November 19" */
export function formatDayLong(date: string) {
  const d = parseDay(date);
  return `${WEEKDAY_LONG[d.getUTCDay()]}, ${MONTH_LONG[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "November 19" */
export function formatMonthDayLong(date: string) {
  const d = parseDay(date);
  return `${MONTH_LONG[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** 540 → "9:00 am" */
export function formatTime(minutes: number) {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 < 12 ? "am" : "pm";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

/** 540 → "9 am", 570 → "9:30 am" */
export function formatTimeCompact(minutes: number) {
  const m = minutes % 60;
  if (m !== 0) return formatTime(minutes);
  const h24 = Math.floor(minutes / 60) % 24;
  const suffix = h24 < 12 ? "am" : "pm";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12} ${suffix}`;
}

/** [480, 1020] → "8 am – 5 pm" */
export function formatRange([a, b]: readonly [number, number]) {
  return `${formatTimeCompact(a)} – ${formatTimeCompact(b)}`;
}

/** 28900 → "$289", 12950 → "$129.50" */
export function formatMoney(cents: number) {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(brand.locale, {
    style: "currency",
    currency: brand.currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** 90 → "90 min", 120 → "2 hr" */
export function formatDuration(min: number) {
  if (min < 60 || min % 60 !== 0) return `${min} min`;
  return `${min / 60} hr`;
}

/** "1990-04-12" → "04/12/1990" */
export function formatDob(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${m}/${d}/${y}`;
}

/** Digits → "(608) 555-0142" */
export function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (digits.length !== 10) return raw;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** Date object → "Wed, 11/18 · 2:30 pm" in office time. */
export function formatStamp(at: Date | string, timeZone: string = brand.timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(at));
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const minutes = (Number(get("hour")) % 24) * 60 + Number(get("minute"));
  return `${formatDayShort(date)} · ${formatTime(minutes)}`;
}
