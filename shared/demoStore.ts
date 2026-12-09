import type {
  Booking,
  BookingEvent,
  CoverageKind,
  HealthForm,
  InsurancePlan,
  Provider,
  VisitType,
} from "../drizzle/schema";
import { brand } from "./brand.config";
import { addDays, formatDayShort, formatTime, officeNow } from "./format";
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
} from "./sampleData";
import { buildAvailability, freeStarts, isSlotFree, type Busy } from "./slots";

export class DemoStoreError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT" | "FORBIDDEN" | "UNAUTHORIZED",
    message: string
  ) {
    super(message);
    this.name = "DemoStoreError";
  }
}

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type DemoState = {
  seedDate: string;
  nextBookingId: number;
  nextEventId: number;
  bookings: Booking[];
  events: BookingEvent[];
};

const STORAGE_KEY = "brightwater-demo-state-v1";

function buildStaticCatalog() {
  const now = new Date();
  const visitTypes: VisitType[] = sampleVisitTypes.map((v, i) => ({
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
    updatedAt: now,
  }));

  const providers: Provider[] = sampleProviders.map((p, i) => ({
    id: i + 1,
    name: p.name,
    shortName: p.shortName,
    credential: p.credential,
    role: p.role,
    visitTypeKeys: [...p.visitTypeKeys],
    hours: p.hours.map(h => (h ? ([...h] as [number, number]) : null)),
    timeOff: [],
    sortOrder: p.sortOrder,
    active: true,
    createdAt: now,
    updatedAt: now,
  }));

  const plans: InsurancePlan[] = samplePlans.map((name, i) => ({
    id: i + 1,
    name,
    network: "PPO",
    sortOrder: i + 1,
    active: true,
    createdAt: now,
  }));

  return { visitTypes, providers, plans };
}

function buildSeedState(vts: VisitType[], provs: Provider[], plans: InsurancePlan[]): DemoState {
  const today = officeNow().date;
  const busy: Busy[] = [];
  const bookings: Booking[] = [];
  const events: BookingEvent[] = [];
  let nextBookingId = 1;
  let nextEventId = 1;
  let made = 0;

  const healthFor = (s: SampleBooking): HealthForm | null =>
    s.forms
      ? {
          conditions: s.conditions ?? [],
          none: (s.conditions ?? []).length === 0,
          medications: s.conditions?.includes("thinners") ? "Warfarin 5 mg" : "",
        }
      : null;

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

    const bookingId = nextBookingId++;
    bookings.push({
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
      updatedAt: created,
    });

    events.push({
      id: nextEventId++,
      bookingId,
      kind: "requested",
      detail: "Request sent online",
      actor: "patient",
      createdAt: created,
    });
    if (s.rescheduled) {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "rescheduled",
        detail: "Moved to a later time",
        actor: "patient",
        createdAt: after(35, 25),
      });
    }
    if (s.forms) {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "forms",
        detail: "Health history done",
        actor: "patient",
        createdAt: after(12, 30),
      });
    }
    if (s.status === "confirmed") {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "confirmed",
        detail: "Confirmed by the front desk",
        actor: "office",
        createdAt: confirmAt,
      });
    }
    if (s.status === "cancelled") {
      events.push({
        id: nextEventId++,
        bookingId,
        kind: "cancelled",
        detail: "Cancelled by patient",
        actor: "patient",
        createdAt: cancelAt,
      });
    }
    made++;
  }

  return {
    seedDate: today,
    nextBookingId: Math.max(nextBookingId, 1000),
    nextEventId: Math.max(nextEventId, 1000),
    bookings,
    events,
  };
}

function hydrateDates(raw: DemoState): DemoState {
  return {
    ...raw,
    bookings: raw.bookings.map(b => ({
      ...b,
      createdAt: new Date(b.createdAt),
      updatedAt: new Date(b.updatedAt),
    })),
    events: raw.events.map(e => ({
      ...e,
      createdAt: new Date(e.createdAt),
    })),
  };
}

export type DemoCreateBookingInput = {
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

export function createDemoStore(storage?: StorageLike) {
  const { visitTypes, providers, plans } = buildStaticCatalog();
  let memoryState: DemoState | null = null;

  const loadState = (): DemoState => {
    const today = officeNow().date;
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = hydrateDates(JSON.parse(raw) as DemoState);
          if (parsed.seedDate === today) return parsed;
          // New calendar day: refresh sample rows while preserving user-created bookings (id >= 1000).
          const userBookings = parsed.bookings.filter(b => b.id >= 1000);
          const userIds = new Set(userBookings.map(b => b.id));
          const userEvents = parsed.events.filter(e => userIds.has(e.bookingId));
          const fresh = buildSeedState(visitTypes, providers, plans);
          const merged: DemoState = {
            seedDate: today,
            nextBookingId: Math.max(fresh.nextBookingId, parsed.nextBookingId),
            nextEventId: Math.max(fresh.nextEventId, parsed.nextEventId),
            bookings: [...fresh.bookings, ...userBookings],
            events: [...fresh.events, ...userEvents],
          };
          storage.setItem(STORAGE_KEY, JSON.stringify(merged));
          return merged;
        }
      } catch {
        // Fallback to fresh seed if storage is corrupted or blocked
      }
      const fresh = buildSeedState(visitTypes, providers, plans);
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignore quota / private mode errors
      }
      return fresh;
    }
    if (!memoryState || memoryState.seedDate !== today) {
      memoryState = buildSeedState(visitTypes, providers, plans);
    }
    return memoryState;
  };

  const saveState = (state: DemoState) => {
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage write errors
      }
    } else {
      memoryState = state;
    }
  };

  const busyInRange = (state: DemoState, from: string, to: string, excludeId?: number): Busy[] =>
    state.bookings
      .filter(b => b.date >= from && b.date <= to && b.status !== "cancelled" && b.id !== excludeId)
      .map(b => ({
        id: b.id,
        providerId: b.providerId,
        date: b.date,
        startMin: b.startMin,
        durationMin: b.durationMin,
      }));

  const isPastBooking = (b: Pick<Booking, "date" | "startMin">) => {
    const now = officeNow();
    return b.date < now.date || (b.date === now.date && b.startMin < now.minutes);
  };

  const publicProvider = (p: Provider) => ({
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    credential: p.credential,
    role: p.role,
    visitTypeKeys: p.visitTypeKeys,
    hours: p.hours,
  });

  return {
    catalog() {
      const state = loadState();
      const from = officeNow().date;
      const days = brand.scheduling.bookingWindowDays;
      const busy = busyInRange(state, from, addDays(from, days));
      const next: Record<string, { date: string; t: number; providerId: number } | null> = {};
      for (const visit of visitTypes) {
        const avail = buildAvailability({ visit, providers, busy, from, days });
        const day = avail.find(d => d.slots.length > 0);
        next[visit.key] = day ? { date: day.date, t: day.slots[0].t, providerId: day.slots[0].p[0] } : null;
      }
      return {
        today: from,
        visitTypes,
        providers: providers.map(publicProvider),
        plans: plans.map(p => ({ id: p.id, name: p.name, network: p.network })),
        next,
      };
    },

    availability(input: { visitKey: string; providerId?: number | null; token?: string }) {
      const state = loadState();
      const visit = visitTypes.find(v => v.key === input.visitKey);
      if (!visit) throw new DemoStoreError("NOT_FOUND", "Visit type not found");
      let excludeBookingId: number | undefined;
      let durationMin: number | undefined;
      if (input.token) {
        const own = state.bookings.find(b => b.token === input.token);
        excludeBookingId = own?.id;
        durationMin = own?.durationMin;
      }
      const from = officeNow().date;
      const days = brand.scheduling.bookingWindowDays;
      const busy = busyInRange(state, from, addDays(from, days), excludeBookingId);
      return buildAvailability({
        visit,
        providers,
        busy,
        from,
        days,
        providerId: input.providerId ?? null,
        durationMin,
      });
    },

    createBooking(input: DemoCreateBookingInput) {
      const state = loadState();
      const visit = visitTypes.find(v => v.key === input.visitKey && v.active);
      if (!visit) throw new DemoStoreError("NOT_FOUND", "Visit type not found");
      const prov = providers.find(p => p.id === input.providerId);
      if (!prov) throw new DemoStoreError("NOT_FOUND", "Provider or visit not found");

      let insuranceName: string | null = null;
      let insurancePlanId: number | null = null;
      if (input.coverage === "insurance") {
        if (input.insurancePlanId) {
          const plan = plans.find(p => p.id === input.insurancePlanId);
          if (!plan) throw new DemoStoreError("BAD_REQUEST", "Unknown insurance plan");
          insuranceName = plan.name;
          insurancePlanId = plan.id;
        } else {
          insuranceName = (input.insuranceOther ?? "").trim() || "Other plan";
        }
      }

      const busy = busyInRange(state, input.date, input.date);
      if (
        !isSlotFree({
          visit,
          provider: prov,
          busy,
          date: input.date,
          startMin: input.startMin,
          durationMin: visit.durationMin,
        })
      ) {
        throw new DemoStoreError("CONFLICT", "That time was just taken. Please pick another.");
      }

      const now = new Date();
      const bookingId = state.nextBookingId++;
      const token = newBookingToken();
      const code = newBookingCode();
      const booking: Booking = {
        id: bookingId,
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
        createdAt: now,
        updatedAt: now,
      };
      state.bookings.push(booking);
      state.events.push({
        id: state.nextEventId++,
        bookingId,
        kind: "requested",
        detail: "Request sent online",
        actor: "patient",
        createdAt: now,
      });
      if (input.health) {
        state.events.push({
          id: state.nextEventId++,
          bookingId,
          kind: "forms",
          detail: "Health history done",
          actor: "patient",
          createdAt: now,
        });
      }
      saveState(state);
      return { token, code };
    },

    booking(token: string) {
      const state = loadState();
      const b = state.bookings.find(x => x.token === token);
      if (!b) return null;
      const visit = visitTypes.find(v => v.id === b.visitTypeId) ?? null;
      const prov = providers.find(p => p.id === b.providerId) ?? null;
      const events = state.events
        .filter(e => e.bookingId === b.id)
        .slice()
        .sort((a, c) => c.createdAt.getTime() - a.createdAt.getTime() || c.id - a.id);
      const { id: _id, ...booking } = b;
      return {
        booking,
        visit,
        provider: prov
          ? { id: prov.id, name: prov.name, shortName: prov.shortName, credential: prov.credential, role: prov.role }
          : null,
        events,
        today: officeNow(),
      };
    },

    reschedule(input: { token: string; date: string; startMin: number; providerId: number }) {
      const state = loadState();
      const b = state.bookings.find(x => x.token === input.token);
      if (!b) throw new DemoStoreError("NOT_FOUND", "Booking not found");
      if (b.status === "cancelled") throw new DemoStoreError("BAD_REQUEST", "This visit is cancelled.");
      if (isPastBooking(b)) throw new DemoStoreError("BAD_REQUEST", "This visit already happened.");
      const visit = visitTypes.find(v => v.id === b.visitTypeId);
      if (!visit) throw new DemoStoreError("NOT_FOUND", "Visit type not found");
      const prov = providers.find(p => p.id === input.providerId);
      if (!prov) throw new DemoStoreError("NOT_FOUND", "Provider or visit not found");

      const busy = busyInRange(state, input.date, input.date, b.id);
      if (
        !isSlotFree({
          visit,
          provider: prov,
          busy,
          date: input.date,
          startMin: input.startMin,
          durationMin: b.durationMin,
        })
      ) {
        throw new DemoStoreError("CONFLICT", "That time was just taken. Please pick another.");
      }

      const before = `${formatDayShort(b.date)} ${formatTime(b.startMin)}`;
      const after = `${formatDayShort(input.date)} ${formatTime(input.startMin)}`;
      b.date = input.date;
      b.startMin = input.startMin;
      b.providerId = input.providerId;
      b.status = "requested";
      b.updatedAt = new Date();
      state.events.push({
        id: state.nextEventId++,
        bookingId: b.id,
        kind: "rescheduled",
        detail: `Moved from ${before} to ${after}`,
        actor: "patient",
        createdAt: new Date(),
      });
      saveState(state);
      return { ok: true } as const;
    },

    cancel(token: string) {
      const state = loadState();
      const b = state.bookings.find(x => x.token === token);
      if (!b) throw new DemoStoreError("NOT_FOUND", "Booking not found");
      if (b.status === "cancelled") return { ok: true } as const;
      if (isPastBooking(b)) throw new DemoStoreError("BAD_REQUEST", "This visit already happened.");
      b.status = "cancelled";
      b.updatedAt = new Date();
      state.events.push({
        id: state.nextEventId++,
        bookingId: b.id,
        kind: "cancelled",
        detail: "Cancelled by patient",
        actor: "patient",
        createdAt: new Date(),
      });
      saveState(state);
      return { ok: true } as const;
    },

    saveForms(token: string, health: HealthForm) {
      const state = loadState();
      const b = state.bookings.find(x => x.token === token);
      if (!b) throw new DemoStoreError("NOT_FOUND", "Booking not found");
      const wasDone = b.formsDone;
      b.health = health;
      b.formsDone = true;
      b.updatedAt = new Date();
      state.events.push({
        id: state.nextEventId++,
        bookingId: b.id,
        kind: "forms",
        detail: wasDone ? "Health history updated" : "Health history done",
        actor: "patient",
        createdAt: new Date(),
      });
      saveState(state);
      return { ok: true } as const;
    },
  };
}
