import { Dot, Key, KeyLink, Slide } from "@/components/braun";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { addressLine, mailHref, mapHref, smsHref, telHref, waHref } from "@/lib/contact";
import { trpc } from "@/lib/trpc";
import type { Catalog } from "@/lib/types";
import { cn } from "@/lib/utils";
import { dayWord, shortWhen } from "@/lib/when";
import { brand, type WeekdayKey } from "@shared/brand.config";
import {
  formatDuration,
  formatMoney,
  formatRange,
  formatTime,
  weekdayLong,
  weekdayOf,
  weekdayShort,
} from "@shared/format";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";

export default function Home() {
  const { data: cat } = trpc.public.catalog.useQuery(undefined, { refetchInterval: 60_000 });
  return (
    <div className="min-h-screen bg-paper">
      <Hero cat={cat} />
      <Visits cat={cat} />
      <Insurance cat={cat} />
      <Schedule cat={cat} />
      <Office cat={cat} />
      <SiteFooter />
    </div>
  );
}

/* ---------------- First screen: sunlit room, headline, one control console ---------------- */

function Hero({ cat }: { cat: Catalog | undefined }) {
  const headline = brand.hero.headline.trim();
  const stop = headline.endsWith(".");
  // Keep the last two words together so the final line never holds one word.
  const words = (stop ? headline.slice(0, -1) : headline).replace(/\s+(\S+)$/, "\u00a0$1");

  return (
    <section className="relative isolate overflow-hidden bg-[radial-gradient(120%_70%_at_100%_0%,#ffffff_0%,#f6f5f1_55%,#ebeae4_100%)] lg:bg-none lg:flex lg:flex-col lg:min-h-[max(780px,100svh)]">
      {/* Desktop: the room fills the screen; a soft daylight wash keeps the left wall calm for type. */}
      <div className="hidden lg:block absolute inset-0 -z-10">
        <img src={brand.hero.image} alt={brand.hero.imageAlt} className="h-full w-full object-cover object-[40%_55%] scale-[1.16] origin-[20%_78%]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(252,251,249,0.9)_0%,rgba(252,251,249,0.74)_28%,rgba(252,251,249,0.28)_46%,rgba(252,251,249,0)_60%)]" />
        <div className="absolute inset-x-0 top-0 h-[220px] bg-[linear-gradient(180deg,rgba(252,251,249,0.72)_0%,rgba(252,251,249,0)_100%)]" />
        <div className="absolute inset-0 shadow-[inset_0_-160px_160px_-120px_rgba(60,40,20,0.28)]" />
      </div>

      <SiteHeader wide />

      <div className="hero-wrap pb-10 lg:flex-1 lg:flex lg:flex-col lg:justify-between lg:pt-[clamp(8px,3vh,48px)] lg:pb-[clamp(48px,7vh,96px)]">
        <div>
          <h1 className="font-headline font-bold text-graphite text-[54px] leading-[0.98] tracking-[-0.045em] md:text-[84px] lg:text-[clamp(92px,6.9vw,138px)] lg:leading-[0.95] max-w-[6.9em]">
            {words}
            {stop && (
              <>
                <span aria-hidden className="hero-dot" />
                <span className="sr-only">.</span>
              </>
            )}
          </h1>
          <p className="mt-4 md:mt-6 lg:mt-8 text-[18px] md:text-[22px] lg:text-[clamp(20px,1.4vw,27px)] leading-[1.4] text-ink-2 max-w-[26ch] lg:max-w-none lg:whitespace-nowrap">
            {brand.hero.subline}
          </p>
        </div>

        {/* Mobile: the room, large, under the headline */}
        <div className="lg:hidden -mx-5 md:-mx-10 mt-7 h-[330px] md:h-[480px] overflow-hidden">
          <img src={brand.hero.image} alt={brand.hero.imageAlt} className="h-full w-full object-cover object-[74%_62%]" />
        </div>

        <Console cat={cat} className="-mt-14 lg:mt-12" />
      </div>
    </section>
  );
}

/** The one key step: pick a reason, see the next real opening, take it. */
function Console({ cat, className }: { cat: Catalog | undefined; className?: string }) {
  const [, navigate] = useLocation();
  const [visitKey, setVisitKey] = useState<string | null>(null);
  useEffect(() => {
    if (cat && !visitKey) setVisitKey(cat.visitTypes[0]?.key ?? null);
  }, [cat, visitKey]);

  const visit = cat?.visitTypes.find(v => v.key === visitKey);
  const next = visitKey && cat ? cat.next[visitKey] : null;
  const provider = next ? cat?.providers.find(p => p.id === next.providerId) : null;
  const takeHref = visit && next ? `/book?visit=${visit.key}&date=${next.date}&t=${next.t}&p=${next.providerId}` : null;

  return (
    <div className={cn("device relative p-3 md:p-4 lg:p-5 w-full lg:w-[min(860px,54vw)]", className)}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)] gap-3 lg:gap-4">
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:gap-2.5" role="radiogroup" aria-label="Reason for visit">
          {cat
            ? cat.visitTypes.map(v => (
                <Key
                  key={v.key}
                  role="radio"
                  aria-checked={v.key === visitKey}
                  on={v.key === visitKey}
                  onClick={() => setVisitKey(v.key)}
                  className="min-h-[84px] lg:min-h-[62px] flex-col lg:flex-row items-start lg:items-center justify-between gap-1 lg:gap-3 px-4 py-3 lg:px-5 lg:py-0 text-left"
                >
                  <span className="flex w-full lg:w-auto items-start lg:items-center justify-between lg:justify-start gap-2 lg:gap-3">
                    <Dot tone={v.key === visitKey ? "signal" : "off"} className="order-2 lg:order-none mt-1.5 lg:mt-0" />
                    <span className="text-[17px] lg:text-[19px] font-semibold leading-tight">{v.name}</span>
                  </span>
                  <span className="text-[16px] lg:text-[18px] text-ink-3 tnum">{formatDuration(v.durationMin)}</span>
                </Key>
              ))
            : Array.from({ length: 4 }).map((_, i) => <div key={i} className="key min-h-[84px] lg:min-h-[62px] opacity-60" aria-hidden />)}
        </div>

        <div className="flex flex-col gap-3">
          <div className="readout flex-1 flex flex-col justify-between gap-3 px-5 py-4 lg:px-6 lg:py-5">
            <div className="flex items-baseline justify-between gap-4 text-[16px] lg:text-[18px]">
              <span className="readout-label">Next opening</span>
              <span className="readout-label tnum truncate">
                {provider && visit ? `${provider.shortName} · ${formatDuration(visit.durationMin)}` : " "}
              </span>
            </div>
            <div className="flex flex-col font-headline tnum whitespace-nowrap" aria-live="polite">
              {next && cat ? (
                <>
                  <span key={`${visitKey}-d`} className="step-in text-[26px] lg:text-[30px] font-semibold tracking-[-0.02em] leading-tight">
                    {dayWord(next.date, cat.today)}
                  </span>
                  <span key={`${visitKey}-t`} className="step-in text-[52px] lg:text-[68px] font-semibold leading-[1] tracking-[-0.035em]">
                    {formatTime(next.t)}
                  </span>
                </>
              ) : (
                <span className="text-[30px] lg:text-[38px] font-semibold opacity-40">{cat ? brand.contact.phoneDisplay : "—"}</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-2.5">
            <Key
              tone="signal"
              disabled={!takeHref}
              onClick={() => takeHref && navigate(takeHref)}
              className="min-h-[62px] px-4 text-[18px] lg:text-[19px] font-semibold tnum whitespace-nowrap"
            >
              {next && cat ? `Take ${shortWhen(next.date, next.t, cat.today)}` : "Book a visit"}
            </Key>
            <Key
              tone="grey"
              disabled={!visit}
              onClick={() => visit && navigate(`/book?visit=${visit.key}&step=time`)}
              className="min-h-[62px] px-5 text-[18px] whitespace-nowrap"
            >
              Other times
            </Key>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Visits: spec rows ---------------- */

function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-8 font-headline font-bold text-[32px] md:text-[44px] leading-[1.05] tracking-[-0.035em] text-graphite">
      {children}
    </h2>
  );
}

function Visits({ cat }: { cat: Catalog | undefined }) {
  return (
    <section className="wrap py-14 md:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] gap-6 lg:gap-14">
        <SectionTitle id="visits">Visits and prices</SectionTitle>
        <div className="panel-flat overflow-hidden">
          <div className="hidden md:grid grid-cols-[minmax(0,1fr)_100px_170px_110px] gap-6 px-7 pt-5 pb-3 text-[16px] text-ink-3">
            <span>Visit</span>
            <span>Length</span>
            <span>Without insurance</span>
            <span />
          </div>
          {(cat?.visitTypes ?? []).map((v, i) => (
            <div
              key={v.key}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_100px_170px_110px] gap-x-6 gap-y-1 items-center px-5 md:px-7 py-5",
                i > 0 && "border-t hair"
              )}
            >
              <div className="min-w-0">
                <div className="text-[19px] md:text-[21px] font-semibold font-headline tracking-[-0.015em]">{v.name}</div>
                <div className="text-[16px] md:text-[17px] text-ink-2 mt-0.5">{v.summary}</div>
                <div className="md:hidden mt-1 text-[16px] text-graphite tnum">
                  {formatDuration(v.durationMin)} · {v.selfPayCents ? formatMoney(v.selfPayCents) : "Free"}
                </div>
              </div>
              <div className="hidden md:block text-[18px] tnum">{formatDuration(v.durationMin)}</div>
              <div className="hidden md:block text-[18px] tnum">{v.selfPayCents ? formatMoney(v.selfPayCents) : "Free"}</div>
              <Link href={`/book?visit=${v.key}`} className="key key-grey px-5 text-[17px]">
                Book
              </Link>
            </div>
          ))}
          {!cat && <div className="h-[360px]" />}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Insurance switch ---------------- */

function Insurance({ cat }: { cat: Catalog | undefined }) {
  const [insured, setInsured] = useState(true);
  const m = brand.membership;
  return (
    <section className="wrap py-14 md:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] gap-6 lg:gap-14">
        <div className="flex flex-col gap-6 items-start">
          <SectionTitle id="insurance">Insurance</SectionTitle>
          <Slide
            label="Insurance"
            value={insured}
            onChange={setInsured}
            left="I have insurance"
            right="No insurance"
            className="lg:flex-col lg:w-full lg:[&>button]:justify-start"
          />
        </div>

        {insured ? (
          <div key="plans" className="panel-flat step-in p-5 md:p-7">
            <div className="grid sm:grid-cols-2 gap-x-10">
              {(cat?.plans ?? []).map((p, i) => (
                <div
                  key={p.id}
                  className={cn("flex items-center justify-between gap-4 py-3.5", i > 0 && "border-t hair", i === 1 && "sm:border-t-0")}
                >
                  <span className="text-[18px]">{p.name}</span>
                  <span className="text-[16px] text-ink-3">{p.network}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 pt-5 border-t hair text-[17px] text-ink-2">
              Not listed? Choose “Other plan” when you book and we check it before your visit.
            </p>
          </div>
        ) : (
          <div key="member" className="panel step-in p-5 md:p-7 grid grid-cols-1 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] gap-6 md:gap-10">
            <div className="readout p-5 md:p-6 flex flex-col justify-between gap-8">
              <span className="readout-label text-[16px]">{m.name}</span>
              <div className="font-headline tnum">
                <div className="text-[52px] md:text-[64px] font-semibold leading-none tracking-[-0.03em]">{formatMoney(m.priceYear * 100)}</div>
                <div className="readout-label text-[17px] mt-2">
                  a year · kids under {m.childAge}: {formatMoney(m.childPriceYear * 100)}
                </div>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-6">
              <ul className="flex flex-col">
                {m.includes.map((line, i) => (
                  <li key={line} className={cn("flex items-center gap-3 py-3 text-[18px]", i > 0 && "border-t hair")}>
                    <Dot tone="go" />
                    {line}
                  </li>
                ))}
              </ul>
              <Link href="/book?coverage=membership" className="key key-dark text-[17px] md:text-[18px]">
                Book with membership
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Provider hours matrix ---------------- */

const WORK_DAYS: WeekdayKey[] = [1, 2, 3, 4, 5];

function Schedule({ cat }: { cat: Catalog | undefined }) {
  const todayWd = cat ? weekdayOf(cat.today) : 1;
  const providers = useMemo(() => cat?.providers ?? [], [cat]);
  const days = useMemo(() => {
    const extra = ([6, 0] as WeekdayKey[]).filter(d => providers.some(p => p.hours[d]));
    return [...WORK_DAYS, ...extra];
  }, [providers]);
  const [picked, setPicked] = useState<WeekdayKey | null>(null);
  const day: WeekdayKey = picked ?? (days.includes(todayWd as WeekdayKey) ? (todayWd as WeekdayKey) : days[0]);

  return (
    <section className="wrap py-14 md:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] gap-6 lg:gap-14">
        <SectionTitle>Who’s in when</SectionTitle>

        <div className="hidden md:block panel-flat overflow-hidden">
          <div className="grid" style={{ gridTemplateColumns: `minmax(0,1.55fr) repeat(${days.length}, minmax(0,1fr))` }}>
            <div className="px-7 pt-5 pb-3" />
            {days.map(d => (
              <div key={d} className="pt-5 pb-3 px-2 text-[16px] text-ink-3 flex items-center gap-2">
                {weekdayShort(d)}
                {d === todayWd && <Dot tone="signal" />}
              </div>
            ))}
            {providers.map(p => (
              <div key={p.id} className="contents">
                <div className="px-7 py-5 border-t hair">
                  <div className="text-[19px] font-semibold font-headline tracking-[-0.015em]">{p.name}</div>
                  <div className="text-[16px] text-ink-2">
                    {p.credential} · {p.role}
                  </div>
                </div>
                {days.map(d => {
                  const h = p.hours[d];
                  return (
                    <div key={d} className={cn("px-2 py-5 border-t hair text-[17px] tnum flex items-center", !h && "text-ink-3")}>
                      {h ? formatRange(h).replace(" – ", "–") : "—"}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="md:hidden flex flex-col gap-4">
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
            {days.map(d => (
              <Key key={d} on={d === day} onClick={() => setPicked(d)} className="px-0 text-[16px] flex-col gap-1">
                {weekdayShort(d)}
                <Dot tone={d === day ? "signal" : "off"} className="!w-[6px] !h-[6px]" />
              </Key>
            ))}
          </div>
          <div className="panel-flat">
            {providers.map((p, i) => {
              const h = p.hours[day];
              return (
                <div key={p.id} className={cn("flex items-center justify-between gap-4 px-5 py-4", i > 0 && "border-t hair")}>
                  <div className="min-w-0">
                    <div className="text-[18px] font-semibold font-headline">{p.shortName}</div>
                    <div className="text-[16px] text-ink-2 truncate">{p.role}</div>
                  </div>
                  <span className={cn("text-[17px] tnum shrink-0", !h && "text-ink-3")}>{h ? formatRange(h) : "Off"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Office ---------------- */

function Office({ cat }: { cat: Catalog | undefined }) {
  const todayWd = cat ? weekdayOf(cat.today) : -1;
  const hello = `Hi ${brand.shortName}, `;
  const order: WeekdayKey[] = [1, 2, 3, 4, 5, 6, 0];
  return (
    <section className="wrap py-14 md:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] gap-6 lg:gap-14">
        <SectionTitle id="office">The office</SectionTitle>
        <div className="panel p-5 md:p-7 grid grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] gap-8 md:gap-10">
          <div className="flex flex-col gap-6">
            <div>
              <div className="font-headline font-semibold text-[24px] md:text-[28px] leading-tight tracking-[-0.02em]">{brand.address.street}</div>
              <div className="text-[18px] md:text-[20px] text-ink-2 mt-1">
                {brand.address.suite && <>{brand.address.suite} · </>}
                {brand.address.city}, {brand.address.state} {brand.address.zip}
              </div>
              <p className="text-[17px] text-ink-2 mt-3">{brand.address.arrival}</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <KeyLink href={mapHref()} target="_blank" rel="noreferrer" tone="dark" className="col-span-2 text-[17px]">
                Directions
              </KeyLink>
              <KeyLink href={telHref()} className="text-[17px]">Call</KeyLink>
              <KeyLink href={smsHref(hello)} className="text-[17px]">Text</KeyLink>
              <KeyLink href={waHref(hello)} target="_blank" rel="noreferrer" className="text-[17px]">WhatsApp</KeyLink>
              <KeyLink href={mailHref(`Question for ${brand.shortName}`)} className="text-[17px]">Email</KeyLink>
            </div>
          </div>
          <div className="readout p-5 md:p-6 self-start w-full">
            {order.map(d => {
              const h = brand.officeHours[d];
              const isToday = d === todayWd;
              return (
                <div key={d} className="flex items-center justify-between gap-4 py-2 text-[17px] tnum">
                  <span className={cn("flex items-center gap-2.5", isToday ? "text-paper" : "readout-label")}>
                    <Dot tone={isToday ? (h ? "go" : "signal") : "off"} className={cn(!isToday && "opacity-30")} />
                    {weekdayLong(d)}
                  </span>
                  <span className={isToday ? "text-paper" : "readout-label"}>{h ? formatRange(h) : "Closed"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <span className="sr-only">{addressLine()}</span>
    </section>
  );
}
