import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { localTrpcBatchFetch } from "../client/src/lib/localTrpc";

function createPublicCtx(): { ctx: TrpcContext; headers: Record<string, string> } {
  const headers: Record<string, string> = {};
  const ctx: TrpcContext = {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = value;
      },
      clearCookie() {},
    } as unknown as TrpcContext["res"],
  };
  return { ctx, headers };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("no-DB demo fallback", () => {
  it("loads catalog, availability, and booking lifecycle through appRouter without DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { ctx, headers } = createPublicCtx();
    const caller = appRouter.createCaller(ctx);

    const cat = await caller.public.catalog();
    expect(headers["x-brightwater-demo"]).toBe("1");
    expect(cat.visitTypes).toHaveLength(4);
    expect(cat.providers).toHaveLength(3);
    expect(cat.plans).toHaveLength(8);
    expect(Object.keys(cat.next)).toHaveLength(4);

    const nextNewPatient = cat.next["new-patient"];
    expect(nextNewPatient).toBeTruthy();

    const avail = await caller.public.availability({ visitKey: "new-patient", providerId: null });
    expect(avail.length).toBeGreaterThan(0);

    const created = await caller.public.createBooking({
      visitKey: "new-patient",
      providerId: nextNewPatient!.providerId,
      date: nextNewPatient!.date,
      startMin: nextNewPatient!.t,
      coverage: "insurance",
      insurancePlanId: cat.plans[0]!.id,
      firstName: "Alex",
      lastName: "Morgan",
      dob: "1992-05-14",
      phone: "6085550199",
      email: "alex.morgan@example.com",
      note: "First visit",
      health: { conditions: [], none: true, medications: "" },
    });
    expect(created.token.length).toBeGreaterThanOrEqual(8);
    expect(created.code).toMatch(/^BW-/);

    const loaded = await caller.public.booking({ token: created.token });
    expect(loaded).not.toBeNull();
    expect(loaded?.booking.firstName).toBe("Alex");
    expect(loaded?.events.length).toBeGreaterThanOrEqual(2);

    await expect(
      caller.public.createBooking({
        visitKey: "new-patient",
        providerId: nextNewPatient!.providerId,
        date: nextNewPatient!.date,
        startMin: nextNewPatient!.t,
        coverage: "self_pay",
        firstName: "Duplicate",
        lastName: "Patient",
        dob: "1990-01-01",
        phone: "6085550188",
        email: "dup@example.com",
      })
    ).rejects.toThrow(/just taken/i);

    await caller.public.cancel({ token: created.token });
    const cancelled = await caller.public.booking({ token: created.token });
    expect(cancelled?.booking.status).toBe("cancelled");
  });

  it("still denies admin endpoints when unauthenticated", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { ctx } = createPublicCtx();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.admin.day({ date: "2026-12-09" })).rejects.toThrow(/permission/i);
  });

  it("serves batched tRPC responses via localTrpcBatchFetch", async () => {
    const res = await localTrpcBatchFetch("http://localhost/api/trpc/auth.me,public.catalog?batch=1", {
      method: "GET",
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-brightwater-demo")).toBe("1");
    const json = (await res.json()) as Array<{ result: { data: { json: unknown } } }>;
    expect(json).toHaveLength(2);
    expect(json[0]!.result.data.json).toBeNull();
    const catalog = json[1]!.result.data.json as { visitTypes: unknown[]; providers: unknown[]; plans: unknown[] };
    expect(catalog.visitTypes).toHaveLength(4);
    expect(catalog.providers).toHaveLength(3);
    expect(catalog.plans).toHaveLength(8);
  });
});
