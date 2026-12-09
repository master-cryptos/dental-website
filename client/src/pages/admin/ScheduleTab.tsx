import { Dot, Key } from "@/components/braun";
import { trpc } from "@/lib/trpc";
import type { Outputs } from "@/lib/types";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import {
  addDays,
  formatDayLong,
  formatDuration,
  formatMonthDay,
  formatTime,
  formatTimeCompact,
  officeNow,
  weekdayOf,
  weekdayShort,
} from "@shared/format";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookingDrawer } from "./BookingDrawer";

type Day = Outputs["admin"]["day"];
type Row = Day["bookings"][number];

const HOUR_PX = 120; // a 30-minute visit stays a 56px tap target

export function ScheduleTab({ openId, setOpenId }: { openId: number | null; setOpenId: (id: number | null) => void }) {
  const [date, setDate] = useState(() => officeNow().date);
  const q = trpc.admin.day.useQuery({ date }, { refetchInterval: 20_000, placeholderData: prev => prev });
  const d = q.data;
  const [mobileProvider, setMobileProvider] = useState<number | null>(null);

  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>(`[data-day="${date}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [date, d?.today]);

  const strip = useMemo(() => {
    const today = d?.today ?? officeNow().date;
    return Array.from({ length: 14 }, (_, i) => addDays(today, i - 3)).filter(x => {
      const wd = weekdayOf(x);
      return wd !== 0 && wd !== 6;
    });
  }, [d?.today]);

  const visitName = (id: number) => d?.visitTypes.find(v => v.id === id)?.name ?? "Visit";
  const live = (d?.bookings ?? []).filter(b => b.status !== "cancelled");
  const waiting = live.filter(b => b.status === "requested").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-[30px] md:text-[42px] leading-[1.05] tracking-[-0.035em]">{formatDayLong(date)}</h1>
          <div className="mt-1 text-[17px] text-ink-2 tnum flex items-center gap-4">
            <span>{live.length} booked</span>
            {waiting > 0 && (
              <span className="flex items-center gap-2">
                <Dot tone="signal" /> {waiting} to confirm
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Key tone="grey" aria-label="Previous day" onClick={() => setDate(addDays(date, weekdayOf(date) === 1 ? -3 : -1))} className="w-[56px] px-0">
            <ChevronLeft className="size-5" />
          </Key>
          <Key tone="grey" onClick={() => setDate(d?.today ?? officeNow().date)} className="px-5 text-[17px]">
            Today
          </Key>
          <Key tone="grey" aria-label="Next day" onClick={() => setDate(addDays(date, weekdayOf(date) === 5 ? 3 : 1))} className="w-[56px] px-0">
            <ChevronRight className="size-5" />
          </Key>
        </div>
      </div>

      <div ref={stripRef} className="no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 flex gap-2 overflow-x-auto pb-2">
        {strip.map(x => {
          const c = d?.counts[x];
          const on = x === date;
          const closed = brand.scheduling.closedDates.includes(x);
          return (
            <Key
              key={x}
              data-day={x}
              on={on}
              onClick={() => setDate(x)}
              className={cn("shrink-0 w-[84px] h-[92px] flex-col gap-1 px-0 tnum", closed && !on && "opacity-45")}
            >
              <span className="text-[16px] leading-none">{x === d?.today ? "Today" : weekdayShort(weekdayOf(x))}</span>
              <span className="text-[18px] font-semibold font-headline leading-none">{formatMonthDay(x)}</span>
              {closed ? (
                <span className="text-[16px] text-ink-3 leading-none mt-1">Closed</span>
              ) : (
                <span className="flex items-center gap-1.5 text-[16px] text-ink-3 leading-none mt-1">
                  <Dot tone={c?.requested ? "signal" : on ? "go" : "off"} className="!w-[7px] !h-[7px]" />
                  {(c?.requested ?? 0) + (c?.confirmed ?? 0)}
                </span>
              )}
            </Key>
          );
        })}
      </div>

      {d && (
        <>
          <DesktopGrid day={d} onOpen={setOpenId} visitName={visitName} />
          <MobileList day={d} onOpen={setOpenId} visitName={visitName} providerId={mobileProvider} setProviderId={setMobileProvider} />
        </>
      )}

      <BookingDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function hoursFor(p: Day["providers"][number], date: string) {
  if (brand.scheduling.closedDates.includes(date) || p.timeOff.includes(date)) return null;
  return p.hours[weekdayOf(date)] ?? null;
}

function DesktopGrid({ day, onOpen, visitName }: { day: Day; onOpen: (id: number) => void; visitName: (id: number) => string }) {
  const provs = day.providers;
  const spans = provs.map(p => hoursFor(p, day.date)).filter(Boolean) as Array<[number, number]>;
  const bookings = day.bookings;
  const minStart = Math.min(...spans.map(s => s[0]), ...bookings.map(b => b.startMin), 8 * 60);
  const maxEnd = Math.max(...spans.map(s => s[1]), ...bookings.map(b => b.startMin + b.durationMin), 17 * 60);
  const start = Math.floor(minStart / 60) * 60;
  const end = Math.ceil(maxEnd / 60) * 60;
  const hours = Array.from({ length: (end - start) / 60 }, (_, i) => start + i * 60);
  const y = (min: number) => ((min - start) / 60) * HOUR_PX;
  const { lunch } = brand.scheduling;

  return (
    <div className="hidden md:block panel-flat overflow-hidden">
      <div className="grid border-b hair" style={{ gridTemplateColumns: `88px repeat(${provs.length}, minmax(0,1fr))` }}>
        <div />
        {provs.map(p => {
          const h = hoursFor(p, day.date);
          return (
            <div key={p.id} className="px-4 py-4 border-l hair">
              <div className="text-[18px] font-semibold font-headline tracking-[-0.015em]">{p.shortName}</div>
              <div className="text-[16px] text-ink-3 tnum">{h ? `${formatTimeCompact(h[0])} – ${formatTimeCompact(h[1])}` : "Off"}</div>
            </div>
          );
        })}
      </div>
      <div className="grid relative" style={{ gridTemplateColumns: `88px repeat(${provs.length}, minmax(0,1fr))`, height: hours.length * HOUR_PX }}>
        <div className="relative">
          {hours.map(h => (
            <div key={h} className="absolute right-3 text-[16px] text-ink-3 tnum -translate-y-1/2" style={{ top: y(h) }}>
              {h === start ? "" : formatTimeCompact(h)}
            </div>
          ))}
        </div>
        {provs.map(p => {
          const h = hoursFor(p, day.date);
          const mine = bookings.filter(b => b.providerId === p.id);
          return (
            <div key={p.id} className="relative border-l hair bg-recess/60">
              {h && <div className="absolute inset-x-0 bg-surface" style={{ top: y(h[0]), height: y(h[1]) - y(h[0]) }} />}
              {h && lunch.start >= h[0] && lunch.end <= h[1] && (
                <div
                  className="absolute inset-x-0 grille opacity-40"
                  style={{ top: y(lunch.start), height: y(lunch.end) - y(lunch.start) }}
                  aria-label="Lunch"
                />
              )}
              {hours.map(hr => (
                <div key={hr} className="absolute inset-x-0 border-t hair" style={{ top: y(hr) }} />
              ))}
              {mine.map(b => (
                <Block key={b.id} b={b} top={y(b.startMin)} height={(b.durationMin / 60) * HOUR_PX} name={visitName(b.visitTypeId)} onOpen={onOpen} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Block({ b, top, height, name, onOpen }: { b: Row; top: number; height: number; name: string; onOpen: (id: number) => void }) {
  const cancelled = b.status === "cancelled";
  const short = height < 80;
  return (
    <button
      type="button"
      onClick={() => onOpen(b.id)}
      style={{ top: top + 2, height: height - 4 }}
      className={cn(
        "key absolute left-2 right-2 !min-h-0 !items-start !justify-start flex-col !gap-0 px-3 py-2 text-left overflow-hidden",
        cancelled && "opacity-45",
        b.status === "requested" && "ring-2 ring-signal/70"
      )}
    >
      <span className={cn("flex items-center gap-2 w-full", short && "text-[16px]")}>
        <Dot tone={b.status === "confirmed" ? "go" : b.status === "requested" ? "signal" : "off"} />
        <span className={cn("font-semibold truncate text-[17px]", cancelled && "line-through")}>
          {b.firstName} {b.lastName}
        </span>
        {short && <span className="text-ink-3 tnum text-[16px] ml-auto shrink-0">{formatTime(b.startMin)}</span>}
      </span>
      {!short && (
        <span className="text-[16px] text-ink-2 truncate w-full tnum">
          {formatTime(b.startMin)} · {name}
        </span>
      )}
    </button>
  );
}

function MobileList({
  day,
  onOpen,
  visitName,
  providerId,
  setProviderId,
}: {
  day: Day;
  onOpen: (id: number) => void;
  visitName: (id: number) => string;
  providerId: number | null;
  setProviderId: (id: number | null) => void;
}) {
  const rows = day.bookings.filter(b => providerId == null || b.providerId === providerId);
  const pname = (id: number) => day.providers.find(p => p.id === id)?.shortName ?? "";
  return (
    <div className="md:hidden flex flex-col gap-4">
      <div className="no-scrollbar -mx-5 px-5 flex gap-2 overflow-x-auto pb-1">
        {[{ id: null as number | null, shortName: "Everyone" }, ...day.providers].map(p => (
          <Key key={p.id ?? "all"} tone="grey" on={providerId === p.id} onClick={() => setProviderId(p.id)} className="shrink-0 px-4 text-[16px]">
            <Dot tone={providerId === p.id ? "signal" : "off"} />
            {p.shortName}
          </Key>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="panel-flat p-6 text-[17px] text-ink-2">Nothing booked.</div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rows.map(b => (
            <button
              key={b.id}
              type="button"
              onClick={() => onOpen(b.id)}
              className={cn("key !justify-start !items-stretch gap-4 px-4 py-3.5 text-left", b.status === "cancelled" && "opacity-50")}
            >
              <span className="w-[76px] shrink-0 tnum">
                <span className="block text-[18px] font-semibold font-headline">{formatTime(b.startMin)}</span>
                <span className="block text-[16px] text-ink-3">{formatDuration(b.durationMin)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("flex items-center gap-2 text-[17px] font-semibold", b.status === "cancelled" && "line-through")}>
                  <Dot tone={b.status === "confirmed" ? "go" : b.status === "requested" ? "signal" : "off"} />
                  <span className="truncate">
                    {b.firstName} {b.lastName}
                  </span>
                </span>
                <span className="block text-[16px] text-ink-2 truncate">
                  {visitName(b.visitTypeId)} · {pname(b.providerId)}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
