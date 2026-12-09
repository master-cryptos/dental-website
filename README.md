# Brightwater Family Dental — New Patient Booking

A booking site for a family dental office: new patients pick a reason, their insurance (or the in-house membership), a real open time and fill a short health form. Each booking gets a private status page, and the office runs its day from `/admin`. All names and records are fictional samples.

**To make it yours, read [CUSTOMIZE.md](./CUSTOMIZE.md).** Almost everything lives in `shared/brand.config.ts`; providers, visits and insurance plans are edited in `/admin` → Setup.

Commands:

- `pnpm dev` — development server (port 3000).
- `pnpm build` / `pnpm start` — production build and server.
- `pnpm db:migrate` — apply database migrations (the server also does this on start).
- `pnpm sample:clear` — remove the sample bookings.
- `pnpm check` — type check.
