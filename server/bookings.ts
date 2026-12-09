import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { brand } from "@shared/brand.config";
import { addDays, formatDayShort, formatPhone, formatTime, officeNow } from "@shared/format";
import {
  bookingEvents,
  bookings,
  insurancePlans,
  providers,
  visitTypes,
  type Booking,
  type CoverageKind,
  type HealthForm,
} from "../drizzle/schema";
import { notifyOwner } from "./_core/notification";
import { getDb } from "./db";
import { newBookingCode, newBookingToken } from "./seed";
import { buildAvailability, isSlotFree, type Busy } from "./slots";

export async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database is not available" });
  return db;
}

type Db = Awaited<ReturnType<typeof requireDb>>;

export async function loadCatalog(db: Db, includeInactive = false) {
  const [vts, provs, plans] = await Promise.all([
    db.select().from(visitTypes).orderBy(asc(visitTypes.sortOrder), asc(visitTypes.id)),
    db.select().from(providers).orderBy(asc(providers.sortOrder), asc(providers.id)),
    db.select().from(insurancePlans).orderBy(asc(insurancePlans.sortOrder), asc(insurancePlans.id)),
  ]);
  if (includeInactive) return { visitTypes: vts, providers: provs, plans };
  return {
    visitTypes: vts.filter(v => v.active),
    providers: provs.filter(p => p.active),
    plans: plans.filter(p => p.active),
  };
}

/** Non-cancelled bookings in a date range, as busy blocks. */
export async function loadBusy(db: Db, from: string, to: string, excludeId?: number) {
  const rows = await db
    .select({
      id: bookings.id,
      providerId: bookings.providerId,
      date: bookings.date,
      startMin: bookings.startMin,
      durationMin: bookings.durationMin,
    })
    .from(bookings)
    .where(and(gte(bookings.date, from), lte(bookings.date, to), ne(bookings.status, "cancelled")));
  return rows.filter(r => r.id !== excludeId) as Busy[];
}

export async function availability(
  db: Db,
  opts: { visitKey: string; providerId?: number | null; excludeBookingId?: number; office?: boolean; durationMin?: number }
) {
  const { visitTypes: vts, providers: provs } = await loadCatalog(db, false);
  const visit = vts.find(v => v.key === opts.visitKey);
  if (!visit) throw new TRPCError({ code: "NOT_FOUND", message: "Visit type not found" });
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
    earliest: opts.office ? officeNow() : undefined,
  });
}

/** Earliest opening per visit type (home page readout). */
export async function nextOpenings(db: Db) {
  const { visitTypes: vts, providers: provs } = await loadCatalog(db, false);
  const from = officeNow().date;
  const days = brand.scheduling.bookingWindowDays;
  const busy = await loadBusy(db, from, addDays(from, days));
  const out: Record<string, { date: string; t: number; providerId: number } | null> = {};
  for (const visit of vts) {
    const avail = buildAvailability({ visit, providers: provs, busy, from, days });
    const day = avail.find(d => d.slots.length > 0);
    out[visit.key] = day ? { date: day.date, t: day.slots[0].t, providerId: day.slots[0].p[0] } : null;
  }
  return out;
}

async function addEvent(db: Db, bookingId: number, kind: string, detail: string, actor: "patient" | "office") {
  await db.insert(bookingEvents).values({ bookingId, kind, detail: detail.slice(0, 255), actor });
}

async function safeNotify(title: string, content: string) {
  try {
    await notifyOwner({ title: title.slice(0, 1200), content: content.slice(0, 20000) });
  } catch (error) {
    console.warn("[Notify] Owner notification failed", error instanceof Error ? error.message : error);
  }
}

/** Check + write inside one transaction with the provider row locked, so two people can't take one slot. */
async function withSlotLock<T>(
  db: Db,
  args: { providerId: number; date: string; startMin: number; durationMin: number; visitKey: string; excludeId?: number; office?: boolean },
  write: (tx: Db) => Promise<T>
): Promise<T> {
  return db.transaction(async tx => {
    const [prov] = await tx.select().from(providers).where(eq(providers.id, args.providerId)).for("update");
    const [visit] = await tx.select().from(visitTypes).where(eq(visitTypes.key, args.visitKey));
    if (!prov || !visit) throw new TRPCError({ code: "NOT_FOUND", message: "Provider or visit not found" });
    const busy = (await loadBusy(tx as unknown as Db, args.date, args.date, args.excludeId)) as Busy[];
    const ok = isSlotFree({
      visit,
      provider: prov,
      busy,
      date: args.date,
      startMin: args.startMin,
      durationMin: args.durationMin,
      earliest: args.office ? officeNow() : undefined,
    });
    if (!ok) throw new TRPCError({ code: "CONFLICT", message: "That time was just taken. Please pick another." });
    return write(tx as unknown as Db);
  });
}

/** Re-reads a booking inside a transaction with its row locked; refuses cancelled or started visits. */
async function lockOpenBooking(tx: Db, id: number) {
  const [cur] = await tx.select().from(bookings).where(eq(bookings.id, id)).for("update");
  if (!cur) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  if (cur.status === "cancelled") throw new TRPCError({ code: "BAD_REQUEST", message: "This visit is cancelled." });
  return cur;
}

export type CreateBookingInput = {
  visitKey: string;
  providerId: number;
  date: string;
  startMin: number;
  coverage: CoverageKind;
  insurancePlanId?: number | null;
  insuranceOther?: string | null;
  memberId?: string | null;
  firstName: string;
  lastName: string;
  dob: string;
  phone: string;
  email: string;
  note?: string | null;
  health?: HealthForm | null;
};

export async function createBooking(db: Db, input: CreateBookingInput) {
  const [visit] = await db.select().from(visitTypes).where(eq(visitTypes.key, input.visitKey));
  if (!visit || !visit.active) throw new TRPCError({ code: "NOT_FOUND", message: "Visit type not found" });
  let insuranceName: string | null = null;
  let insurancePlanId: number | null = null;
  if (input.coverage === "insurance") {
    if (input.insurancePlanId) {
      const [plan] = await db.select().from(insurancePlans).where(eq(insurancePlans.id, input.insurancePlanId));
      if (!plan) throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown insurance plan" });
      insuranceName = plan.name;
      insurancePlanId = plan.id;
    } else {
      insuranceName = (input.insuranceOther ?? "").trim() || "Other plan";
    }
  }
  const token = newBookingToken();
  const code = newBookingCode();
  const id = await withSlotLock(
    db,
    { providerId: input.providerId, date: input.date, startMin: input.startMin, durationMin: visit.durationMin, visitKey: visit.key },
    async tx => {
      const [res] = await tx.insert(bookings).values({
        token,
        code,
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
      });
      const bookingId = Number((res as unknown as { insertId: number }).insertId);
      await tx.insert(bookingEvents).values({ bookingId, kind: "requested", detail: "Request sent online", actor: "patient" });
      if (input.health) {
        await tx.insert(bookingEvents).values({ bookingId, kind: "forms", detail: "Health history done", actor: "patient" });
      }
      return bookingId;
    }
  );
  const [prov] = await db.select().from(providers).where(eq(providers.id, input.providerId));
  const coverageText =
    input.coverage === "insurance" ? insuranceName : input.coverage === "membership" ? brand.membership.name : "Pay per visit";
  await safeNotify(
    `New booking request ${code}: ${visit.name}`,
    [
      `${visit.name} · ${formatDayShort(input.date)} at ${formatTime(input.startMin)} with ${prov?.name ?? "provider"}`,
      `Patient: ${input.firstName} ${input.lastName} · ${formatPhone(input.phone)} · ${input.email}`,
      `Coverage: ${coverageText}`,
      `Health forms: ${input.health ? "done" : "not yet"}`,
      input.note ? `Note: ${input.note}` : "",
      "Confirm it in /admin.",
    ]
      .filter(Boolean)
      .join("\n")
  );
  return { id, token, code };
}

export async function bookingByToken(db: Db, token: string) {
  const [b] = await db.select().from(bookings).where(eq(bookings.token, token));
  return b ?? null;
}

export async function bookingDetail(db: Db, b: Booking) {
  const [[visit], [prov], events] = await Promise.all([
    db.select().from(visitTypes).where(eq(visitTypes.id, b.visitTypeId)),
    db.select().from(providers).where(eq(providers.id, b.providerId)),
    db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, b.id)).orderBy(desc(bookingEvents.createdAt), desc(bookingEvents.id)),
  ]);
  return {
    booking: b,
    visit: visit ?? null,
    provider: prov ? { id: prov.id, name: prov.name, shortName: prov.shortName, credential: prov.credential, role: prov.role } : null,
    events,
  };
}

export function isPast(b: Pick<Booking, "date" | "startMin">) {
  const now = officeNow();
  return b.date < now.date || (b.date === now.date && b.startMin < now.minutes);
}

export async function patientReschedule(db: Db, token: string, slot: { date: string; startMin: number; providerId: number }) {
  const b = await bookingByToken(db, token);
  if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status === "cancelled") throw new TRPCError({ code: "BAD_REQUEST", message: "This visit is cancelled." });
  if (isPast(b)) throw new TRPCError({ code: "BAD_REQUEST", message: "This visit already happened." });
  const [visit] = await db.select().from(visitTypes).where(eq(visitTypes.id, b.visitTypeId));
  if (!visit) throw new TRPCError({ code: "NOT_FOUND", message: "Visit type not found" });
  const before = `${formatDayShort(b.date)} ${formatTime(b.startMin)}`;
  const after = `${formatDayShort(slot.date)} ${formatTime(slot.startMin)}`;
  await withSlotLock(
    db,
    { ...slot, durationMin: b.durationMin, visitKey: visit.key, excludeId: b.id },
    async tx => {
      await lockOpenBooking(tx, b.id);
      await tx.update(bookings).set({ ...slot, status: "requested" }).where(eq(bookings.id, b.id));
      await addEvent(tx, b.id, "rescheduled", `Moved from ${before} to ${after}`, "patient");
    }
  );
  await safeNotify(
    `Reschedule ${b.code}: ${b.firstName} ${b.lastName}`,
    `${visit.name} moved from ${before} to ${after}. Please confirm the new time in /admin.\nPhone: ${formatPhone(b.phone)}`
  );
}

export async function patientCancel(db: Db, token: string) {
  const b = await bookingByToken(db, token);
  if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status === "cancelled") return;
  if (isPast(b)) throw new TRPCError({ code: "BAD_REQUEST", message: "This visit already happened." });
  const changed = await db.transaction(async tx => {
    const [cur] = await tx.select().from(bookings).where(eq(bookings.id, b.id)).for("update");
    if (!cur || cur.status === "cancelled") return false;
    await tx.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, b.id));
    await addEvent(tx as unknown as Db, b.id, "cancelled", "Cancelled by patient", "patient");
    return true;
  });
  if (!changed) return;
  await safeNotify(
    `Cancelled ${b.code}: ${b.firstName} ${b.lastName}`,
    `${formatDayShort(b.date)} at ${formatTime(b.startMin)} is free again.\nPhone: ${formatPhone(b.phone)}`
  );
}

export async function patientSaveForms(db: Db, token: string, health: HealthForm) {
  const b = await bookingByToken(db, token);
  if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  await db.update(bookings).set({ health, formsDone: true }).where(eq(bookings.id, b.id));
  await addEvent(db, b.id, "forms", b.formsDone ? "Health history updated" : "Health history done", "patient");
}

/* ---------- office ---------- */

export async function officeDay(db: Db, date: string) {
  const { providers: provs, visitTypes: vts } = await loadCatalog(db, true);
  const rows = await db
    .select()
    .from(bookings)
    .where(eq(bookings.date, date))
    .orderBy(asc(bookings.startMin));
  return {
    date,
    providers: provs.filter(p => p.active || rows.some(r => r.providerId === p.id)),
    visitTypes: vts,
    bookings: rows,
  };
}

export async function officeRequests(db: Db) {
  const today = officeNow().date;
  return db
    .select()
    .from(bookings)
    .where(and(eq(bookings.status, "requested"), gte(bookings.date, today)))
    .orderBy(asc(bookings.date), asc(bookings.startMin));
}

export async function officeCounts(db: Db, from: string, days: number) {
  const to = addDays(from, days - 1);
  const rows = await db
    .select({ date: bookings.date, status: bookings.status })
    .from(bookings)
    .where(and(gte(bookings.date, from), lte(bookings.date, to), inArray(bookings.status, ["requested", "confirmed"])));
  const out: Record<string, { requested: number; confirmed: number }> = {};
  for (const r of rows) {
    out[r.date] ??= { requested: 0, confirmed: 0 };
    out[r.date][r.status as "requested" | "confirmed"]++;
  }
  return out;
}

export async function officeConfirm(db: Db, id: number) {
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id));
  if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status !== "requested") return b;
  await db.transaction(async tx => {
    const [cur] = await tx.select().from(bookings).where(eq(bookings.id, id)).for("update");
    if (!cur || cur.status !== "requested") return;
    await tx.update(bookings).set({ status: "confirmed" }).where(eq(bookings.id, id));
    await addEvent(tx as unknown as Db, id, "confirmed", "Confirmed by the front desk", "office");
  });
}

export async function officeCancel(db: Db, id: number) {
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id));
  if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  if (b.status === "cancelled") return;
  await db.transaction(async tx => {
    const [cur] = await tx.select().from(bookings).where(eq(bookings.id, id)).for("update");
    if (!cur || cur.status === "cancelled") return;
    await tx.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, id));
    await addEvent(tx as unknown as Db, id, "cancelled", "Cancelled by the office", "office");
  });
}

export async function officeMove(db: Db, id: number, slot: { date: string; startMin: number; providerId: number }) {
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id));
  if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
  const [visit] = await db.select().from(visitTypes).where(eq(visitTypes.id, b.visitTypeId));
  if (!visit) throw new TRPCError({ code: "NOT_FOUND", message: "Visit type not found" });
  const [prov] = await db.select().from(providers).where(eq(providers.id, slot.providerId));
  const before = `${formatDayShort(b.date)} ${formatTime(b.startMin)}`;
  const after = `${formatDayShort(slot.date)} ${formatTime(slot.startMin)}`;
  await withSlotLock(
    db,
    { ...slot, durationMin: b.durationMin, visitKey: visit.key, excludeId: b.id, office: true },
    async tx => {
      await lockOpenBooking(tx, id);
      await tx.update(bookings).set({ ...slot, status: "confirmed" }).where(eq(bookings.id, id));
      await addEvent(tx, id, "moved", `Moved by the office from ${before} to ${after}${prov ? ` with ${prov.shortName}` : ""}`, "office");
    }
  );
}
