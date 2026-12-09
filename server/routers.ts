import { COOKIE_NAME } from "@shared/const";
import { createDemoStore, DemoStoreError } from "@shared/demoStore";
import { addDays, officeNow } from "@shared/format";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { bookings, insurancePlans, providers, visitTypes } from "../drizzle/schema";
import { getSessionCookieOptions } from "./_core/cookies";
import type { TrpcContext } from "./_core/context";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import {
  availability,
  bookingByToken,
  bookingDetail,
  createBooking,
  loadCatalog,
  nextOpenings,
  officeCancel,
  officeConfirm,
  officeCounts,
  officeDay,
  officeMove,
  officeRequests,
  patientCancel,
  patientReschedule,
  patientSaveForms,
  requireDb,
} from "./bookings";
import { getDb } from "./db";

let _serverDemoStore: ReturnType<typeof createDemoStore> | null = null;
function getServerDemoStore() {
  _serverDemoStore ??= createDemoStore();
  return _serverDemoStore;
}

function markDemoHeader(ctx: TrpcContext) {
  if (ctx.res && typeof ctx.res.setHeader === "function") {
    ctx.res.setHeader("x-brightwater-demo", "1");
  }
}

function mapDemoError(err: unknown): never {
  if (err instanceof DemoStoreError) {
    throw new TRPCError({ code: err.code, message: err.message });
  }
  throw err;
}

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const minute = z.number().int().min(0).max(24 * 60);
const slotInput = z.object({ date: dateStr, startMin: minute, providerId: z.number().int().positive() });
const healthInput = z.object({
  conditions: z.array(z.string().max(40)).max(20),
  none: z.boolean(),
  medications: z.string().max(500),
});
const hoursInput = z.array(z.tuple([minute, minute]).nullable()).length(7);

/** Public shape of a provider (no internal fields). */
const publicProvider = (p: typeof providers.$inferSelect) => ({
  id: p.id,
  name: p.name,
  shortName: p.shortName,
  credential: p.credential,
  role: p.role,
  visitTypeKeys: p.visitTypeKeys,
  hours: p.hours,
});

const publicRouter = router({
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
      plans: cat.plans.map(p => ({ id: p.id, name: p.name, network: p.network })),
      next: await nextOpenings(db),
    };
  }),

  availability: publicProcedure
    .input(z.object({ visitKey: z.string().max(40), providerId: z.number().int().nullable().optional(), token: z.string().max(32).optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) {
        markDemoHeader(ctx);
        try {
          return getServerDemoStore().availability({
            visitKey: input.visitKey,
            providerId: input.providerId ?? null,
            token: input.token,
          });
        } catch (err) {
          mapDemoError(err);
        }
      }
      let excludeBookingId: number | undefined;
      let durationMin: number | undefined;
      if (input.token) {
        // Rescheduling: free the patient's own block and search with its saved length.
        const own = await bookingByToken(db, input.token);
        excludeBookingId = own?.id;
        durationMin = own?.durationMin;
      }
      return availability(db, { visitKey: input.visitKey, providerId: input.providerId ?? null, excludeBookingId, durationMin });
    }),

  createBooking: publicProcedure
    .input(
      z.object({
        visitKey: z.string().max(40),
        providerId: z.number().int().positive(),
        date: dateStr,
        startMin: minute,
        coverage: z.enum(["insurance", "membership", "self_pay"]),
        insurancePlanId: z.number().int().nullable().optional(),
        insuranceOther: z.string().max(120).nullable().optional(),
        memberId: z.string().max(64).nullable().optional(),
        firstName: z.string().trim().min(1).max(80),
        lastName: z.string().trim().min(1).max(80),
        dob: dateStr,
        phone: z.string().trim().min(10).max(32),
        email: z.string().trim().email().max(320),
        note: z.string().max(1000).nullable().optional(),
        health: healthInput.nullable().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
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

  booking: publicProcedure.input(z.object({ token: z.string().min(8).max(32) })).query(async ({ ctx, input }) => {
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

  reschedule: publicProcedure
    .input(z.object({ token: z.string().min(8).max(32) }).merge(slotInput))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) {
        markDemoHeader(ctx);
        try {
          return getServerDemoStore().reschedule(input);
        } catch (err) {
          mapDemoError(err);
        }
      }
      const { token, ...slot } = input;
      await patientReschedule(db, token, slot);
      return { ok: true } as const;
    }),

  cancel: publicProcedure.input(z.object({ token: z.string().min(8).max(32) })).mutation(async ({ ctx, input }) => {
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
    return { ok: true } as const;
  }),

  saveForms: publicProcedure
    .input(z.object({ token: z.string().min(8).max(32), health: healthInput }))
    .mutation(async ({ ctx, input }) => {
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
      return { ok: true } as const;
    }),
});

const adminRouter = router({
  day: adminProcedure.input(z.object({ date: dateStr })).query(async ({ input }) => {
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

  booking: adminProcedure.input(z.object({ id: z.number().int() })).query(async ({ input }) => {
    const db = await requireDb();
    const [b] = await db.select().from(bookings).where(eq(bookings.id, input.id));
    if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
    return bookingDetail(db, b);
  }),

  availability: adminProcedure
    .input(z.object({ id: z.number().int(), providerId: z.number().int().nullable().optional() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const [b] = await db.select().from(bookings).where(eq(bookings.id, input.id));
      if (!b) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
      const [vt] = await db.select().from(visitTypes).where(eq(visitTypes.id, b.visitTypeId));
      if (!vt) throw new TRPCError({ code: "NOT_FOUND", message: "Visit type not found" });
      return availability(db, {
        visitKey: vt.key,
        providerId: input.providerId ?? null,
        excludeBookingId: b.id,
        office: true,
        durationMin: b.durationMin,
      });
    }),

  confirm: adminProcedure.input(z.object({ id: z.number().int() })).mutation(async ({ input }) => {
    await officeConfirm(await requireDb(), input.id);
    return { ok: true } as const;
  }),

  cancel: adminProcedure.input(z.object({ id: z.number().int() })).mutation(async ({ input }) => {
    await officeCancel(await requireDb(), input.id);
    return { ok: true } as const;
  }),

  move: adminProcedure.input(z.object({ id: z.number().int() }).merge(slotInput)).mutation(async ({ input }) => {
    const { id, ...slot } = input;
    await officeMove(await requireDb(), id, slot);
    return { ok: true } as const;
  }),

  setup: adminProcedure.query(async () => {
    const db = await requireDb();
    return loadCatalog(db, true);
  }),

  saveProvider: adminProcedure
    .input(
      z.object({
        id: z.number().int().optional(),
        name: z.string().trim().min(1).max(120),
        shortName: z.string().trim().min(1).max(60),
        credential: z.string().trim().max(40),
        role: z.string().trim().max(120),
        visitTypeKeys: z.array(z.string().max(40)).max(30),
        hours: hoursInput,
        timeOff: z.array(dateStr).max(200),
        active: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { id, ...values } = input;
      for (const h of values.hours) {
        if (h && h[1] <= h[0]) throw new TRPCError({ code: "BAD_REQUEST", message: "End time must be after start time." });
      }
      if (id) await db.update(providers).set(values).where(eq(providers.id, id));
      else await db.insert(providers).values({ ...values, sortOrder: 99 });
      return { ok: true } as const;
    }),

  saveVisitType: adminProcedure
    .input(
      z.object({
        id: z.number().int().optional(),
        name: z.string().trim().min(1).max(80),
        summary: z.string().trim().max(160),
        durationMin: z.number().int().min(15).max(240),
        selfPayCents: z.number().int().min(0).max(10_000_000),
        sameDay: z.boolean(),
        active: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { id, ...values } = input;
      if (id) {
        await db.update(visitTypes).set(values).where(eq(visitTypes.id, id));
      } else {
        const base = values.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "visit";
        await db.insert(visitTypes).values({ ...values, key: `${base}-${Date.now().toString(36).slice(-4)}`, sortOrder: 99 });
      }
      return { ok: true } as const;
    }),

  savePlan: adminProcedure
    .input(z.object({ id: z.number().int().optional(), name: z.string().trim().min(1).max(120), active: z.boolean() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { id, ...values } = input;
      if (id) await db.update(insurancePlans).set(values).where(eq(insurancePlans.id, id));
      else await db.insert(insurancePlans).values({ ...values, sortOrder: 99 });
      return { ok: true } as const;
    }),

  deletePlan: adminProcedure.input(z.object({ id: z.number().int() })).mutation(async ({ input }) => {
    const db = await requireDb();
    await db.delete(insurancePlans).where(eq(insurancePlans.id, input.id));
    return { ok: true } as const;
  }),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(async opts => {
      if (!(await getDb())) markDemoHeader(opts.ctx);
      return opts.ctx.user;
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  public: publicRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
