import { brand } from "@shared/brand.config";
import { addDays, officeNow, weekdayOf } from "@shared/format";

export type SlotProvider = {
  id: number;
  hours: Array<[number, number] | null>;
  timeOff: string[];
  visitTypeKeys: string[];
  active: boolean;
};

export type SlotVisitType = {
  key: string;
  durationMin: number;
  sameDay: boolean;
};

export type Busy = {
  id?: number;
  providerId: number;
  date: string;
  startMin: number;
  durationMin: number;
};

export type DayAvailability = {
  date: string;
  /** At least one matching provider works this day. */
  open: boolean;
  /** Sorted by time; p = provider ids free at that time. */
  slots: Array<{ t: number; p: number[] }>;
};

const overlaps = (a: number, aLen: number, b: number, bLen: number) => a < b + bLen && b < a + aLen;

export const officeClosed = (date: string) => brand.scheduling.closedDates.includes(date);

export function providersFor(visitKey: string, providers: SlotProvider[], providerId?: number | null) {
  return providers.filter(
    p => p.active && p.visitTypeKeys.includes(visitKey) && (providerId == null || p.id === providerId)
  );
}

/** Free starts for one provider on one day. Pass `now` = null to ignore lead time (seed). */
export function freeStarts(
  provider: SlotProvider,
  date: string,
  durationMin: number,
  busy: Busy[],
  earliest: { date: string; minutes: number } | null
) {
  const out: number[] = [];
  if (officeClosed(date) || provider.timeOff.includes(date)) return out;
  const hours = provider.hours[weekdayOf(date)];
  if (!hours) return out;
  if (earliest && date < earliest.date) return out;
  const step = brand.scheduling.slotStepMinutes;
  const { lunch } = brand.scheduling;
  const [open, close] = hours;
  const first = Math.ceil(open / step) * step;
  const mine = busy.filter(b => b.providerId === provider.id && b.date === date);
  for (let t = first; t + durationMin <= close; t += step) {
    if (overlaps(t, durationMin, lunch.start, lunch.end - lunch.start)) continue;
    if (earliest && date === earliest.date && t < earliest.minutes) continue;
    if (mine.some(b => overlaps(t, durationMin, b.startMin, b.durationMin))) continue;
    out.push(t);
  }
  return out;
}

export function earliestFor(visit: SlotVisitType) {
  const now = officeNow();
  const lead = visit.sameDay ? brand.scheduling.sameDayLeadMinutes : brand.scheduling.leadMinutes;
  const total = now.minutes + lead;
  if (total >= 24 * 60) return { date: addDays(now.date, 1), minutes: total - 24 * 60 };
  return { date: now.date, minutes: total };
}

export function buildAvailability(opts: {
  visit: SlotVisitType;
  providers: SlotProvider[];
  busy: Busy[];
  from: string;
  days: number;
  providerId?: number | null;
  durationMin?: number;
  /** Office moves use "now" instead of the patient lead time. */
  earliest?: { date: string; minutes: number };
}): DayAvailability[] {
  const pool = providersFor(opts.visit.key, opts.providers, opts.providerId);
  const earliest = opts.earliest ?? earliestFor(opts.visit);
  const duration = opts.durationMin ?? opts.visit.durationMin;
  const result: DayAvailability[] = [];
  for (let i = 0; i < opts.days; i++) {
    const date = addDays(opts.from, i);
    const wd = weekdayOf(date);
    const map = new Map<number, number[]>();
    let open = false;
    for (const p of pool) {
      if (p.hours[wd] && !p.timeOff.includes(date) && !officeClosed(date)) open = true;
      for (const t of freeStarts(p, date, duration, opts.busy, earliest)) {
        const list = map.get(t) ?? [];
        list.push(p.id);
        map.set(t, list);
      }
    }
    const slots = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([t, p]) => ({ t, p }));
    result.push({ date, open, slots });
  }
  return result;
}

export function isSlotFree(opts: {
  visit: SlotVisitType;
  provider: SlotProvider;
  busy: Busy[];
  date: string;
  startMin: number;
  durationMin: number;
  earliest?: { date: string; minutes: number } | null;
}) {
  if (!opts.provider.active || !opts.provider.visitTypeKeys.includes(opts.visit.key)) return false;
  const earliest = opts.earliest === undefined ? earliestFor(opts.visit) : opts.earliest;
  return freeStarts(opts.provider, opts.date, opts.durationMin, opts.busy, earliest).includes(opts.startMin);
}
