/**
 * Harborline Dental — brand + business configuration.
 *
 * Everything that makes this site "your office" lives here. Components read
 * from this file; nothing brand-specific is typed inside components.
 *
 * Lists that the owner edits in /admin (providers and their weekly hours,
 * visit types with durations and prices, insurance plans) live in the
 * database. Their sample rows are in `server/seed.ts`.
 */

export type WeekdayKey = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export const brand = {
  name: "Harborline Dental",
  shortName: "Harborline",
  /** Lowercase wordmark text used next to the mark in the header. */
  wordmark: "harborline",
  wordmarkSuffix: "dental",
  logo: {
    wordmark: "/brand/logo.svg",
    mark: "/brand/mark.svg",
  },
  tagline: "Modern care, calmly delivered.",

  hero: {
    headline: "Start your care with a calmer first visit.",
    subline: "A clear, comfortable new-patient experience with exam, cleaning and x-rays coordinated in one visit.",
    /** Free Unsplash photo by Benyamin Bohlouli, imported locally for reliable loading. */
    image: "/images/hero-clinic.webp",
    imageAlt: "Bright modern dental treatment room with white cabinetry and a blue dental chair",
  },

  contact: {
    phoneDisplay: "(608) 555-0142",
    phoneE164: "+16085550142",
    /** Number used for sms: links. */
    smsE164: "+16085550142",
    /** WhatsApp number, digits only with country code. */
    whatsapp: "16085550142",
    email: "frontdesk@example.com",
  },

  address: {
    street: "418 Lakeside Avenue",
    /** Second address line (suite, floor). Leave "" if none. */
    suite: "Suite 200",
    city: "Madison",
    state: "WI",
    zip: "53704",
    mapUrl: "https://maps.google.com/?q=418+Lakeside+Avenue+Madison+WI+53704",
    arrival: "Free parking behind the building. Elevator to the 2nd floor.",
  },

  /** Front-desk opening hours shown on the site. [open, close] in minutes after midnight, null = closed. */
  officeHours: {
    0: null,
    1: [8 * 60, 17 * 60],
    2: [8 * 60, 19 * 60],
    3: [8 * 60, 17 * 60],
    4: [7 * 60, 16 * 60],
    5: [7 * 60, 13 * 60],
    6: null,
  } as Record<WeekdayKey, [number, number] | null>,

  locale: "en-US",
  currency: "USD",
  timeZone: "America/Chicago",

  scheduling: {
    /** Slots start every N minutes. */
    slotStepMinutes: 30,
    /** How many days ahead patients can book. */
    bookingWindowDays: 21,
    /** Earliest booking for regular visits, in minutes from now. */
    leadMinutes: 120,
    /** Earliest booking for same-day visit types (tooth pain), in minutes from now. */
    sameDayLeadMinutes: 30,
    /** Office-wide lunch break, no slots overlap it. */
    lunch: { start: 12 * 60, end: 13 * 60 },
    /** Whole office closed (holidays). No one can book these days. */
    closedDates: [
      "2026-11-26", // Thanksgiving
      "2026-12-24", // Christmas Eve
      "2026-12-25", // Christmas Day
      "2027-01-01", // New Year's Day
      "2027-05-31", // Memorial Day
      "2027-07-05", // Independence Day (observed)
      "2027-09-06", // Labor Day
      "2027-11-25", // Thanksgiving
      "2027-12-24", // Christmas (observed)
    ] as string[],
    /** Shown on the status page while a request waits. */
    confirmPromise: "We confirm by text within one business day.",
    /** Shown on the status page once the office confirms. */
    confirmedNote: "You're all set. Please come 10 minutes early.",
  },

  /** What to bring, shown on the status page. */
  visitPrep: {
    insurance: "Bring your insurance card and a photo ID.",
    other: "Bring a photo ID.",
  },

  /** In-house plan for patients without insurance. Display only, no payments. */
  membership: {
    name: "Brightwater Membership",
    priceYear: 329,
    childPriceYear: 249,
    childAge: 14,
    includes: [
      "2 exams and cleanings a year",
      "All routine x-rays",
      "1 emergency exam",
      "15% off fillings, crowns and whitening",
    ],
  },

  /** Money text. This template takes no online payments. */
  payment: {
    insurance: "We bill your plan after the visit. Your copay is due at checkout.",
    membership: "Sign up at the front desk on your first visit.",
    selfPay: "Pay at checkout. Card, HSA/FSA card or cash.",
  },

  /** Short medical-history checklist for new patients. Keep it minimal. */
  healthQuestions: [
    { key: "heart", label: "Heart condition or pacemaker" },
    { key: "bp", label: "High blood pressure" },
    { key: "diabetes", label: "Diabetes" },
    { key: "thinners", label: "Blood thinners" },
    { key: "joint", label: "Artificial joint or heart valve" },
    { key: "pregnant", label: "Pregnant or nursing" },
    { key: "allergy", label: "Allergic to penicillin or latex" },
    { key: "nervous", label: "Nervous about dental visits" },
  ],

  privacy: {
    hipaa:
      "We protect your health information under HIPAA. Your answers go only to our care team and are used only for your treatment.",
    lastUpdated: "November 2, 2026",
  },

  social: {
    instagram: "https://www.instagram.com/",
    facebook: "https://www.facebook.com/",
  },

  theme: {
    colors: {
      /** Braun white — page body */
      paper: "#F5F4F0",
      /** Light grey — housings, secondary keys */
      housing: "#D9D8D3",
      /** Graphite — text, primary keys */
      graphite: "#2E2E2E",
      /** Signal orange — the one small "selected / waiting" dot */
      signal: "#E8641B",
      /** Signal green — "confirmed / done" */
      go: "#3B9A5B",
    },
    fonts: {
      headline: "Manrope",
      body: "Inter",
    },
  },

  seo: {
    title: "Harborline Dental — A calmer first visit starts here",
    description:
      "Harborline Dental makes it easy to book a comfortable first visit, from routine exams and cleanings to tooth-pain appointments and whitening consultations.",
  },

  /** Where the sample rows for database lists live. */
  seedFile: "server/seed.ts",
} as const;

export type Brand = typeof brand;
