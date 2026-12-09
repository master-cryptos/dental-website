import { addDays, formatDayShort, formatTime, weekdayOf, weekdayShort } from "@shared/format";

/** "Today" / "Tomorrow" / "Thu, 11/19" */
export function dayWord(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return formatDayShort(date);
}

/** "today 2:30 pm" / "tomorrow 9:00 am" / "Thu 9:00 am" */
export function shortWhen(date: string, t: number, today: string) {
  const w = dayWord(date, today);
  const d = w === "Today" || w === "Tomorrow" ? w.toLowerCase() : weekdayShort(weekdayOf(date));
  return `${d} ${formatTime(t)}`;
}
