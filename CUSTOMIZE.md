# Customize this template

This site is a new-patient booking site for a family dental office. The sample office is **Brightwater Family Dental** in Madison, WI. Everything here is fictional: swap it for your own office in the steps below.

## 1. Quick swap table

| What to change | File | Field |
| --- | --- | --- |
| Office name, short name, wordmark text | `shared/brand.config.ts` | `name`, `shortName`, `wordmark`, `wordmarkSuffix` |
| Hero headline and line under it | `shared/brand.config.ts` | `hero.headline`, `hero.subline` |
| Hero photo | `client/public/images/` + `shared/brand.config.ts` | `hero.image`, `hero.imageAlt` |
| Phone, text number, WhatsApp, email | `shared/brand.config.ts` | `contact.*` |
| Address, map link, parking note | `shared/brand.config.ts` | `address.*` |
| Front-desk hours shown on the site | `shared/brand.config.ts` | `officeHours` |
| Time zone | `shared/brand.config.ts` | `timeZone` |
| Slot length, how far ahead, lunch, holidays | `shared/brand.config.ts` | `scheduling.*` (`closedDates` = whole office closed) |
| Membership plan (price per year, what's included) | `shared/brand.config.ts` | `membership.*` |
| Payment / copay wording | `shared/brand.config.ts` | `payment.*`, `visitPrep.*` |
| Medical-history checklist | `shared/brand.config.ts` | `healthQuestions` |
| HIPAA note on the privacy page | `shared/brand.config.ts` | `privacy.*` |
| Colors and fonts | `shared/brand.config.ts` | `theme.colors`, `theme.fonts` |
| Page title and search description | `shared/brand.config.ts` | `seo.title`, `seo.description` |
| Instagram / Facebook links | `shared/brand.config.ts` | `social.*` |
| Providers, their weekly hours, days off | `/admin` → Setup → Providers | (stored in the database) |
| Visit types, durations, self-pay prices | `/admin` → Setup → Visits | (stored in the database) |
| Insurance plans you accept | `/admin` → Setup → Insurance | (stored in the database) |
| Sample rows a fresh copy starts with | `server/seed.ts` | `sampleProviders`, `sampleVisitTypes`, `samplePlans`, `sampleBookings` |

## 2. Replace the logo

- `client/public/brand/logo.svg` — wordmark (mark + name).
- `client/public/brand/mark.svg` — the square mark alone. `client/public/favicon.svg` is a copy of it; `client/public/apple-touch-icon.png` and `client/public/brand/mark-512.png` are PNG versions.
- The header draws the mark and the `wordmark` text from the config, so a new name shows up without editing SVGs.
- The project icon on Manus comes from `logoUrl` in `app.config.ts`. It must be a public PNG URL. Ask Manus: "Upload my new mark PNG and set it as logoUrl."

## 3. Colors and fonts

Set `theme.colors` in `shared/brand.config.ts`. They become CSS variables at start-up (`client/src/lib/theme.ts`):

- `paper` page background, `housing` light grey keys and panels, `graphite` text and dark keys,
- `signal` the small orange "selected / waiting" light, `go` the green "confirmed / done" light.

Set `theme.fonts.headline` and `theme.fonts.body` to any Google Fonts family names; the page loads them automatically. The look follows Braun / Dieter Rams product design: warm white surfaces, one small signal light, keys with soft real shadows. Keep one signal color so the lights still mean something.

## 4. Business info

- **Contact**: `contact.phoneDisplay` is what people read; `phoneE164`, `smsE164` and `whatsapp` are what the buttons dial. Every Call / Text / WhatsApp / Email button and the prefilled messages read from here.
- **Hours**: `officeHours` is what the home page shows. Bookable times come from each provider's weekly hours in `/admin` → Setup, minus lunch, holidays (`scheduling.closedDates`), each provider's days off and visits already booked.
- **Visits**: names, durations, self-pay prices, and "same day" (tooth pain) are edited in `/admin` → Setup → Visits. Each provider has the visits they can do.
- **Insurance**: the accepted list is edited in `/admin` → Setup → Insurance. Patients can also type a plan that isn't listed.
- **No insurance**: the membership plan in `membership` is shown instead. It is display only.
- **Payments**: the site takes no online payments. `payment.*` is the wording patients see on their status page.

## 5. Edit or clear the sample data

A new copy fills itself on first start: 3 providers, 4 visit types, 8 insurance plans and 19 sample bookings spread around "today" (requested, confirmed, cancelled), all fictional. This runs once, only when the tables are empty (`server/seed.ts`, started from `server/startup.ts`).

- To change what a fresh copy starts with, edit the lists in `server/seed.ts`.
- Before you take real bookings, ask Manus to run `pnpm sample:clear` (`scripts/clear-sample.ts`). It deletes ALL bookings and their history, so never run it once real patients have booked. Providers, visit types and insurance plans stay, and the seed will not refill anything.
- Providers, visits and plans can be renamed or switched off in `/admin` → Setup.

## 6. Owner dashboard and login

- `/admin` (also "Office login" in the footer) uses Manus login. Only the project owner gets the admin role; anyone else who signs in sees "This account can't open the office dashboard." Signing in first does not make someone an admin.
- If you are the owner but are not let in, ask Manus: "Set my account's role to admin in the users table."
- Schedule: one day at a time, one column per provider; tap a visit to confirm it, move it to another time, cancel it, or text / WhatsApp / email the patient with their status link.
- Requests: every visit still waiting for confirmation.
- Setup: providers (hours, days off, visits they do), visit types, insurance plans.
- Each new request, and each reschedule or cancel by a patient, sends you a Manus notification.

Patients never need an account. After booking they land on a private status link (`/r/<code>`) that shows the live status and lets them reschedule, cancel, finish the health form or add the visit to their calendar.

## 7. Optional integrations (ask Manus)

- **Text or email reminders**: "Send the patient an SMS (Twilio) / email when I confirm or move a visit, and a reminder the day before." You will add your own provider key.
- **Online deposits or payments**: "Add Stripe so new patients can pay a deposit when they book."
- **Insurance check**: "Connect an insurance eligibility service to check coverage at booking."
- **Your own domain**: "Connect my domain example-dental.com to this site."
- **Calendar sync**: "Send confirmed visits to our Google Calendar."

## 8. File map

| Path | What it is |
| --- | --- |
| `shared/brand.config.ts` | All brand and business settings |
| `shared/format.ts` | US dates, 12-hour times, dollars, phone format |
| `server/seed.ts` | Sample data and the first-start seed |
| `server/slots.ts` | Open-time rules (hours, lunch, holidays, days off, lead time) |
| `server/bookings.ts` | Create / reschedule / cancel / confirm / move, history and owner notifications |
| `server/routers.ts` | Public and owner-only API |
| `drizzle/schema.ts` | Database tables |
| `scripts/clear-sample.ts` | `pnpm sample:clear` |
| `client/src/pages/Home.tsx` | Home page |
| `client/src/pages/Book.tsx` | 5-step booking (reason, insurance, time, you, health) |
| `client/src/pages/Status.tsx` | Patient status page `/r/:token` |
| `client/src/pages/Privacy.tsx` | Privacy and HIPAA |
| `client/src/pages/admin/` | Owner dashboard (Schedule, Requests, Setup) |
| `client/src/components/braun.tsx` | Keys, lights and switches used everywhere |
| `client/src/components/TimePicker.tsx` | Provider / day / time keys |
| `client/src/components/HealthForm.tsx` | Medical-history checklist |
| `client/src/index.css` | Design system (surfaces, keys, readouts) |
| `client/public/brand/`, `client/public/images/` | Logo files and the hero photo |
