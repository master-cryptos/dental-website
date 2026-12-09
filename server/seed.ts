/**
 * Sample data for Brightwater Family Dental (all fictional).
 *
 * Runs once, automatically, on server start when the seed version is not yet
 * recorded and the tables are empty. Booking dates are placed relative to
 * "today" in the office time zone, so a fresh copy always looks alive.
 *
 * Edit the lists in `shared/sampleData.ts` to change what a fresh copy starts with.
 * Clear the sample bookings later with: pnpm sample:clear
 */
import { eq, sql } from "drizzle-orm";
import {
  appMeta,
  bookingEvents,
  bookings,
  insurancePlans,
  providers,
  visitTypes,
  type HealthForm,
} from "../drizzle/schema";
import { addDays, officeNow } from "@shared/format";
import {
  newBookingCode,
  newBookingToken,
  notAfterNow,
  officeMoment,
  REQUEST_TIMES,
  sampleBookings,
  samplePlans,
  sampleProviders,
  sampleVisitTypes,
  workingDay,
  type SampleBooking,
} from "@shared/sampleData";
import { getDb } from "./db";
import { freeStarts, type Busy } from "./slots";

export const SEED_VERSION = "v1";
export { newBookingCode, newBookingToken, samplePlans, sampleProviders, sampleVisitTypes };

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
