import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

export type Outputs = inferRouterOutputs<AppRouter>;
export type Catalog = Outputs["public"]["catalog"];
export type CatalogVisit = Catalog["visitTypes"][number];
export type CatalogProvider = Catalog["providers"][number];
export type DayAvailability = Outputs["public"]["availability"][number];
export type StatusData = NonNullable<Outputs["public"]["booking"]>;
export type Slot = { date: string; t: number; providerId: number };
export type HealthValue = { conditions: string[]; none: boolean; medications: string };
