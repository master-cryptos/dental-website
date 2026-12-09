# Brightwater Family Dental — New Patient Booking (US-38)

## What we build
A one-business website for a fictional US family dental office. A visitor books a visit without an
account: reason → insurance (or no insurance → membership plan) → date + time slot → patient info →
short health form → booking saved → private status page `/r/:token` (requested → confirmed) with
reschedule, cancel, office address and a forms-done check. The owner runs `/admin` (Manus login,
owner/admin role only): day schedule per provider, confirm / move / cancel, plus editable provider
hours, visit types and insurance list.

## Implementation
- Stack: web-db-user starter (React + Tailwind v4 + wouter, Express + tRPC, Drizzle MySQL).
- `shared/brand.config.ts`: brand, contact, address, hours text, time zone (America/Chicago),
  lunch break, slot step, booking window, membership plan, theme colors/fonts, SEO, FAQ-free.
  Theme colors become CSS variables at startup (`client/src/lib/theme.ts`).
- Tables: `providers` (weekly hours JSON, visit-type keys, time off), `visit_types` (duration,
  self-pay price, same-day flag), `insurance_plans`, `bookings` (date `YYYY-MM-DD` + start minute in
  office time, status `requested|confirmed|cancelled`, coverage, health JSON, formsDone, private
  token, short code), `booking_events` (status-page history), `app_meta` (seed version).
- Startup: run Drizzle migrations, then `server/seed.ts` once (seed version in `app_meta`), with
  dates relative to “today” in the office time zone so a copied project looks alive.
- Slots: `server/slots.ts` builds openings from provider hours − lunch − time off − existing
  non-cancelled bookings, step from config, lead time (same-day only for emergency).
  Booking re-checks the slot inside the mutation (no double booking).
- tRPC routers: `public` (catalog, availability, createBooking, getBooking by token,
  reschedule, cancel, saveForms) and `admin` (adminProcedure: day schedule, requests inbox,
  confirm, move, cancel, setup CRUD). Owner notification on new booking / patient change.
- Contact = links only (tel:, sms:, mailto:, wa.me). No payments, no email/SMS services.
- Pages: `/` home, `/book` flow, `/r/:token` status, `/privacy` (HIPAA note), `/admin`.

## Project structure
- `shared/brand.config.ts` — every brand/business value.
- `drizzle/schema.ts` — tables; `drizzle/*.sql` migrations.
- `server/seed.ts` — sample providers, visit types, plans, bookings.
- `server/slots.ts`, `server/time.ts` — availability + office-time helpers.
- `server/bookings.ts` — booking queries; `server/routers.ts` — tRPC.
- `client/src/components/braun/*` — Key, Dot, Panel, Switch, SlotGrid, DayStrip.
- `client/src/pages/*` — Home, Book, Status, Privacy, Admin.
- `client/src/lib/format.ts` — en-US money/date/time formatting.

## Design
Three directions considered: (a) Swiss International typographic poster grid, p=0.06;
(b) 1970s Scandinavian clinic signage with wood and enamel, p=0.04;
(c) Dieter Rams / Braun functionalism, p=0.08 — chosen (it is the brief’s named style).

- **Design Movement**: Dieter Rams at Braun, 1955–1995 (SK4, T3, ET66, TP1) — “less but better”.
- **Core Principles**: every element has a job; perfect alignment on one grid; controls look like
  physical keys; one signal color at a time.
- **Color Philosophy**: warm white #F5F4F0 body, light grey #D9D8D3 housings, graphite #2E2E2E
  type and primary keys; signal orange #E8641B only as the small “selected/pending” dot, signal
  green #3B9A5B only for “confirmed / done”. Calm, trustworthy, no blue medical gradients.
- **Layout Paradigm**: home first screen = full-bleed sunlit treatment room (orange chair on the
  right) with a white light wash on the left; giant headline (92–138px) on the light area, one
  Braun-style device card (visit keys + readout + orange main key) at the bottom left. Everything
  else sits below the first screen. Mobile: headline, then the photo enlarged, then the card
  overlapping its lower edge. Inner panels sit like devices with real soft shadows.
- **Signature Elements**: rounded-rect keys with top-lit gradient and pressed state; small round
  signal dot; perforated speaker-grille dot field (T3) as a faint panel detail away from text.
- **Interaction Philosophy**: keys press in (inset shadow, 1px travel) and light their dot; the
  readout updates live (next opening, selected time, totals); buttons change their label.
- **Animation**: short, mechanical (120–180 ms ease-out), no bounce; dot fades on, panel steps
  slide 8px; status change dot cross-fades orange → green.
- **Typography System**: Manrope 600/700 headlines, tight tracking (−0.03em), Inter 400/500 body
  and labels; numbers in tabular figures; desktop ≥18px, mobile ≥16px.
- **Brand Essence**: a calm, precise family dental office for busy local families — booking feels
  like using a well-made appliance. Personality: precise, calm, honest.
- **Brand Voice**: short, plain, factual. “New patients welcome this week.” / “Pick a time. We
  confirm by text within one business day.”
- **Wordmark & Logo**: lowercase “brightwater” in Manrope 700 with a graphite rounded-square mark
  holding a light dial ring and an orange signal dot.
- **Signature Brand Color**: signal orange #E8641B as a single dot.
