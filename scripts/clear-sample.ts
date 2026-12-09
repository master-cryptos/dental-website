/**
 * Deletes ALL bookings and their history, real ones included: run it once,
 * before the office takes real bookings. Providers, visit types and insurance
 * plans stay. The seed will not run again (its version stays recorded).
 * Usage: pnpm sample:clear
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/mysql2";
import { bookingEvents, bookings } from "../drizzle/schema";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const db = drizzle(process.env.DATABASE_URL);
  await db.delete(bookingEvents);
  await db.delete(bookings);
  console.log("All bookings cleared.");
  process.exit(0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
