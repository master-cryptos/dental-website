import { cn } from "@/lib/utils";
import type { DayAvailability, Slot } from "@/lib/types";
import { formatMonthDay, formatTime, weekdayOf, weekdayShort } from "@shared/format";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dot, Key } from "./braun";

type ProviderOpt = { id: number; shortName: string };

const PARTS: Array<{ label: string; from: number; to: number }> = [
  { label: "Morning", from: 0, to: 12 * 60 },
  { label: "Afternoon", from: 12 * 60, to: 17 * 60 },
  { label: "Evening", from: 17 * 60, to: 24 * 60 },
];

/**
 * Provider keys + a strip of days + time keys.
 * `days` comes straight from the availability query (all providers);
 * filtering by provider happens here.
 */
export function TimePicker({
  days,
  providers,
  providerId,
  onProviderChange,
  value,
  onChange,
  loading,
}: {
  days: DayAvailability[] | undefined;
  providers: ProviderOpt[];
  providerId: number | null;
  onProviderChange: (id: number | null) => void;
  value: Slot | null;
  onChange: (slot: Slot) => void;
  loading?: boolean;
}) {
  const filtered = useMemo(
    () =>
      (days ?? []).map(d => ({
        ...d,
        slots: providerId == null ? d.slots : d.slots.filter(s => s.p.includes(providerId)),
      })),
    [days, providerId]
  );

  const firstOpen = filtered.find(d => d.slots.length > 0)?.date ?? null;
  const [day, setDay] = useState<string | null>(value?.date ?? null);

  // Keep the selected day valid when the provider filter or data changes.
  useEffect(() => {
    if (!filtered.length) return;
    const current = filtered.find(d => d.date === day);
    if (!current || current.slots.length === 0) {
      setDay(value && filtered.some(d => d.date === value.date && d.slots.length) ? value.date : firstOpen);
    }
  }, [filtered, day, firstOpen, value]);

  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-day="${day}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [day]);

  const selectedDay = filtered.find(d => d.date === day);
  const showProviders = providers.length > 1;

  return (
    <div className="flex flex-col gap-6">
      {showProviders && (
        <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Provider">
          {[{ id: null as number | null, shortName: "Any provider" }, ...providers].map(p => (
            <Key
              key={p.id ?? "any"}
              tone="grey"
              on={providerId === p.id}
              onClick={() => onProviderChange(p.id)}
              className="px-4 text-[16px] md:text-[17px]"
            >
              <Dot tone={providerId === p.id ? "signal" : "off"} />
              {p.shortName}
            </Key>
          ))}
        </div>
      )}

      <div
        ref={stripRef}
        className="no-scrollbar edge-fade -mx-5 px-5 md:mx-0 md:px-0 flex gap-2 overflow-x-auto pb-3 pt-1 snap-x"
        role="radiogroup"
        aria-label="Day"
      >
        {loading && !days
          ? Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="key shrink-0 w-[76px] h-[84px] opacity-60" aria-hidden />
            ))
          : filtered.map(d => {
              const wd = weekdayOf(d.date);
              const has = d.slots.length > 0;
              if (!d.open && (wd === 0 || wd === 6)) return null;
              const on = d.date === day;
              return (
                <Key
                  key={d.date}
                  data-day={d.date}
                  on={on}
                  disabled={!has}
                  onClick={() => setDay(d.date)}
                  className="snap-start shrink-0 w-[76px] h-[84px] flex-col gap-1 px-0 tnum"
                  aria-label={`${weekdayShort(wd)} ${formatMonthDay(d.date)}${has ? "" : ", full"}`}
                >
                  <span className="text-[16px] font-medium leading-none">{weekdayShort(wd)}</span>
                  <span className="text-[18px] font-semibold leading-none font-headline">{formatMonthDay(d.date)}</span>
                  <Dot tone={on ? "signal" : "off"} className="mt-1 !w-[7px] !h-[7px]" />
                </Key>
              );
            })}
      </div>

      <div className="min-h-[220px]">
        {loading && !days ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="key h-[56px] opacity-50" aria-hidden />
            ))}
          </div>
        ) : !selectedDay || selectedDay.slots.length === 0 ? (
          <p className="text-ink-2 py-6">No open times in the next few weeks.</p>
        ) : (
          <div className="flex flex-col gap-5 step-in" key={`${day}-${providerId}`}>
            {PARTS.map(part => {
              const slots = selectedDay.slots.filter(s => s.t >= part.from && s.t < part.to);
              if (!slots.length) return null;
              return (
                <div key={part.label}>
                  <div className="text-[16px] text-ink-3 mb-2.5">{part.label}</div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5" role="radiogroup" aria-label={part.label}>
                    {slots.map(s => {
                      const pid = providerId ?? (value && value.date === selectedDay.date && value.t === s.t && s.p.includes(value.providerId) ? value.providerId : s.p[0]);
                      const on = !!value && value.date === selectedDay.date && value.t === s.t && (providerId == null || value.providerId === providerId);
                      return (
                        <Key
                          key={s.t}
                          on={on}
                          onClick={() => onChange({ date: selectedDay.date, t: s.t, providerId: pid })}
                          className={cn("px-2.5 text-[17px] md:text-[18px] tnum justify-between whitespace-nowrap", on && "font-semibold")}
                        >
                          <span className="flex-1 text-center">{formatTime(s.t)}</span>
                          <Dot tone={on ? "signal" : "off"} className="!w-[7px] !h-[7px] mr-0.5" />
                        </Key>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
