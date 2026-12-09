import { brand } from "@shared/brand.config";

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (date: string, min: number) =>
  `${date.replace(/-/g, "")}T${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");

/** Downloads a calendar file for one visit (office time zone). */
export function downloadIcs(opts: { code: string; title: string; date: string; startMin: number; durationMin: number; details: string }) {
  const { address, timeZone, name } = brand;
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${name}//Booking//EN`,
    "BEGIN:VEVENT",
    `UID:${opts.code}@${name.replace(/\W+/g, "").toLowerCase()}`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=${timeZone}:${stamp(opts.date, opts.startMin)}`,
    `DTEND;TZID=${timeZone}:${stamp(opts.date, opts.startMin + opts.durationMin)}`,
    `SUMMARY:${esc(opts.title)}`,
    `LOCATION:${esc(`${address.street}${address.suite ? `, ${address.suite}` : ""}, ${address.city}, ${address.state} ${address.zip}`)}`,
    `DESCRIPTION:${esc(opts.details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${opts.code}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
