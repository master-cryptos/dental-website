import path from "node:path";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { getDb } from "./db";
import { ensureSeed } from "./seed";

/** Apply checked-in migrations, then add the sample data once. Never blocks startup on failure. */
export async function prepareDatabase() {
  const db = await getDb();
  if (!db) {
    console.warn("[Startup] No database configured; skipping migrations and seed.");
    return;
  }
  try {
    await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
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
