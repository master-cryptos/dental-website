import { Dot, Key, KeyLink } from "@/components/braun";
import { emptyHealth, HealthForm, healthAnswered } from "@/components/HealthForm";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { TimePicker } from "@/components/TimePicker";
import { mailHref, mapHref, smsHref, telHref, waHref } from "@/lib/contact";
import { downloadIcs } from "@/lib/ics";
import { trpc } from "@/lib/trpc";
import type { HealthValue, Slot, StatusData } from "@/lib/types";
import { cn } from "@/lib/utils";
import { shortWhen } from "@/lib/when";
import NotFound from "@/pages/NotFound";
import { brand } from "@shared/brand.config";
import { formatDayLong, formatDuration, formatStamp, formatTime } from "@shared/format";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link, useParams } from "wouter";

type Phase = "requested" | "confirmed" | "cancelled" | "past";

function phaseOf(d: StatusData): Phase {
  const b = d.booking;
  if (b.status === "cancelled") return "cancelled";
  // Same rule as the server: once the visit has started it can no longer be moved or cancelled.
  const past = b.date < d.today.date || (b.date === d.today.date && b.startMin <= d.today.minutes);
  if (past) return "past";
  return b.status;
}

export default function Status() {
  const { token = "" } = useParams<{ token: string }>();
  const okToken = token.length >= 8 && token.length <= 32;
  const q = trpc.public.booking.useQuery({ token }, { refetchInterval: 15_000, enabled: okToken, retry: 1 });

  if (!okToken || q.data === null) return <NotFound />;
  if (!q.data && q.isError) {
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader nav={false} />
        <div className="wrap">
          <div className="panel p-6 md:p-8 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <p className="text-[18px] text-ink-2">Your visit didn’t load.</p>
            <Key tone="dark" onClick={() => q.refetch()} className="px-6 text-[18px]">
              Try again
            </Key>
          </div>
        </div>
      </div>
    );
  }
  if (!q.data) {
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader nav={false} />
        <div className="wrap">
          <div className="panel h-[520px] opacity-70" />
        </div>
      </div>
    );
  }
  return <StatusView data={q.data} token={token} />;
}

function StatusView({ data, token }: { data: StatusData; token: string }) {
  const utils = trpc.useUtils();
  const b = data.booking;
  const phase = phaseOf(data);
  const active = phase === "requested" || phase === "confirmed";
  const fresh = useMemo(() => new URLSearchParams(window.location.search).get("new") === "1", []);

  const refresh = () => utils.public.booking.invalidate({ token });
  const [mode, setMode] = useState<"idle" | "move" | "forms">("idle");
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const cancel = trpc.public.cancel.useMutation({
    onSuccess: () => {
      setArmed(false);
      refresh();
    },
    onError: e => toast.error(e.message),
  });

  const visitName = data.visit?.name ?? "Visit";
  const provider = data.provider;
  const when = `${formatDayLong(b.date)} at ${formatTime(b.startMin)}`;
  const hello = `Hi ${brand.shortName}, this is ${b.firstName} ${b.lastName} (${b.code}, ${visitName}, ${when}). `;

  const headline =
    phase === "requested"
      ? `Request sent, ${b.firstName}.`
      : phase === "confirmed"
        ? `You’re confirmed, ${b.firstName}.`
        : phase === "cancelled"
          ? "This visit is cancelled."
          : "This visit is over.";
  const subline =
    phase === "requested"
      ? brand.scheduling.confirmPromise
      : phase === "confirmed"
        ? brand.scheduling.confirmedNote
        : phase === "cancelled"
          ? "The time is free again. Book a new one any time."
          : "Thanks for coming in.";

  const coverageText =
    b.coverage === "insurance" ? b.insuranceName ?? "Insurance" : b.coverage === "membership" ? brand.membership.name : "Pay per visit";
  const payText =
    b.coverage === "insurance" ? brand.payment.insurance : b.coverage === "membership" ? brand.payment.membership : brand.payment.selfPay;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader nav={false} />
      <main className="wrap pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-6 lg:gap-10 items-start">
          {/* Main device */}
          <div className="flex flex-col gap-6">
            <section className="panel p-4 md:p-8">
              <div className="flex items-center justify-between gap-4 mb-5 md:mb-6">
                <span className="text-[16px] md:text-[17px] text-ink-3 tnum whitespace-nowrap">{b.code}</span>
                <StatusLights phase={phase} fresh={fresh} />
              </div>
              <h1 className="font-headline font-bold text-[34px] md:text-[48px] leading-[1.04] tracking-[-0.035em]">{headline}</h1>
              <p className="mt-3 text-[18px] md:text-[20px] text-ink-2">{subline}</p>

              <div className={cn("readout mt-6 md:mt-8 px-5 py-5 md:px-7 md:py-6", phase === "cancelled" && "opacity-60")}>
                <div className="readout-label text-[16px] md:text-[18px]">{formatDayLong(b.date)}</div>
                <div className="mt-1 font-headline tnum flex flex-wrap items-baseline gap-x-3">
                  <span className={cn("text-[52px] md:text-[72px] font-semibold leading-none tracking-[-0.035em]", phase === "cancelled" && "line-through decoration-2")}>
                    {formatTime(b.startMin)}
                  </span>
                  <span className="readout-label text-[18px] md:text-[22px]">– {formatTime(b.startMin + b.durationMin)}</span>
                </div>
                <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[16px] md:text-[18px]">
                  <span className="text-paper">
                    {visitName} · {formatDuration(b.durationMin)}
                  </span>
                  {provider && (
                    <span className="readout-label">
                      {provider.name}, {provider.credential}
                    </span>
                  )}
                </div>
              </div>

              {active && mode !== "move" && (
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <Key tone="grey" onClick={() => setMode("move")} className="text-[17px] whitespace-nowrap">
                    Reschedule
                  </Key>
                  <Key
                    tone="grey"
                    onClick={() =>
                      downloadIcs({
                        code: b.code,
                        title: `${visitName} · ${brand.name}`,
                        date: b.date,
                        startMin: b.startMin,
                        durationMin: b.durationMin,
                        details: `${provider ? `${provider.name}, ${provider.credential}. ` : ""}${brand.contact.phoneDisplay}. ${window.location.href.split("?")[0]}`,
                      })
                    }
                    className="order-last sm:order-none col-span-2 sm:col-span-1 text-[17px] whitespace-nowrap"
                  >
                    Add to calendar
                  </Key>
                  <Key
                    data-armed={armed}
                    onClick={() => (armed ? cancel.mutate({ token }) : setArmed(true))}
                    disabled={cancel.isPending}
                    className="key-danger text-[17px] whitespace-nowrap px-3"
                  >
                    {cancel.isPending ? "Cancelling…" : armed ? "Tap again to cancel" : "Cancel visit"}
                  </Key>
                </div>
              )}

              {active && mode === "move" && data.visit && (
                <Reschedule
                  token={token}
                  visitKey={data.visit.key}
                  current={{ date: b.date, t: b.startMin, providerId: b.providerId }}
                  today={data.today.date}
                  onClose={() => setMode("idle")}
                  onDone={() => {
                    setMode("idle");
                    refresh();
                  }}
                />
              )}

              {phase === "cancelled" && data.visit && (
                <div className="mt-5">
                  <Link href={`/book?visit=${data.visit.key}`} className="key key-dark w-full text-[17px]">
                    Book a new time
                  </Link>
                </div>
              )}
            </section>

            <div className="hidden lg:block">
              <History events={data.events} />
            </div>
          </div>

          {/* Side column */}
          <div className="flex flex-col gap-6">
            <FormsPanel
              token={token}
              done={b.formsDone}
              initial={b.health ?? emptyHealth}
              open={mode === "forms"}
              setOpen={o => setMode(o ? "forms" : "idle")}
              disabled={phase === "cancelled"}
              onSaved={() => {
                setMode("idle");
                refresh();
              }}
            />

            <section className="panel-flat p-5 md:p-6">
              <div className="text-[16px] text-ink-3">Coverage</div>
              <div className="mt-1 text-[20px] font-semibold font-headline tracking-[-0.015em]">{coverageText}</div>
              {b.memberId && <div className="text-[17px] text-ink-2 tnum">Member ID {b.memberId}</div>}
              <div className="mt-4 pt-4 border-t hair flex flex-col gap-2 text-[17px] text-ink-2">
                <span>{b.coverage === "insurance" ? brand.visitPrep.insurance : brand.visitPrep.other}</span>
                <span>{payText}</span>
              </div>
            </section>

            <section className="panel p-5 md:p-6">
              <div className="font-headline font-semibold text-[22px] leading-tight tracking-[-0.02em]">{brand.address.street}</div>
              <div className="text-[18px] text-ink-2 mt-0.5">
                {brand.address.suite && <>{brand.address.suite} · </>}
                {brand.address.city}, {brand.address.state} {brand.address.zip}
              </div>
              <p className="text-[17px] text-ink-2 mt-3">{brand.address.arrival}</p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <KeyLink href={mapHref()} target="_blank" rel="noreferrer" tone="dark" className="col-span-2 text-[17px]">
                  Directions
                </KeyLink>
                <KeyLink href={telHref()} className="text-[17px]">Call</KeyLink>
                <KeyLink href={smsHref(hello)} className="text-[17px]">Text</KeyLink>
                <KeyLink href={waHref(hello)} target="_blank" rel="noreferrer" className="text-[17px]">WhatsApp</KeyLink>
                <KeyLink href={mailHref(`${b.code} · ${visitName}`, hello)} className="text-[17px]">Email</KeyLink>
              </div>
            </section>

            <div className="lg:hidden">
              <History events={data.events} />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function StatusLights({ phase, fresh }: { phase: Phase; fresh: boolean }) {
  if (phase === "cancelled" || phase === "past") {
    return (
      <span className="flex items-center gap-2.5 text-[16px] md:text-[17px] text-ink-2">
        <Dot />
        {phase === "cancelled" ? "Cancelled" : "Done"}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-4 md:gap-6 text-[16px] md:text-[17px]">
      <span className={cn("flex items-center gap-2.5", phase === "requested" ? "text-graphite" : "text-ink-3")}>
        <Dot tone={phase === "requested" ? "signal" : "off"} large className={cn(phase === "requested" && fresh && "press-in")} />
        Requested
      </span>
      <span className={cn("flex items-center gap-2.5", phase === "confirmed" ? "text-graphite" : "text-ink-3")}>
        <Dot key={phase} tone={phase === "confirmed" ? "go" : "off"} large className={cn(phase === "confirmed" && "press-in")} />
        Confirmed
      </span>
    </span>
  );
}

function Reschedule({
  token,
  visitKey,
  current,
  today,
  onClose,
  onDone,
}: {
  token: string;
  visitKey: string;
  current: Slot;
  today: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { data: cat } = trpc.public.catalog.useQuery();
  const avail = trpc.public.availability.useQuery({ visitKey, providerId: null, token });
  const [providerId, setProviderId] = useState<number | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const move = trpc.public.reschedule.useMutation({
    onSuccess: () => {
      toast.success("New time sent to the office");
      onDone();
    },
    onError: e => {
      toast.error(e.message);
      setSlot(null);
      avail.refetch();
    },
  });
  const providers = (cat?.providers ?? []).filter(p => p.visitTypeKeys.includes(visitKey));
  const same = slot && slot.date === current.date && slot.t === current.t && slot.providerId === current.providerId;

  return (
    <div className="mt-6 pt-6 border-t hair step-in">
      <TimePicker
        days={avail.data}
        loading={avail.isLoading}
        providers={providers}
        providerId={providerId}
        onProviderChange={setProviderId}
        value={slot}
        onChange={setSlot}
      />
      <div className="mt-6 grid grid-cols-[auto_1fr] gap-2.5">
        <Key tone="grey" onClick={onClose} className="px-5 text-[17px]">
          Keep
        </Key>
        <Key
          tone="dark"
          disabled={!slot || !!same || move.isPending}
          onClick={() => slot && move.mutate({ token, date: slot.date, startMin: slot.t, providerId: slot.providerId })}
          className="text-[17px] tnum"
        >
          {move.isPending ? "Moving…" : slot && !same ? `Move to ${shortWhen(slot.date, slot.t, today)}` : "Pick a new time"}
        </Key>
      </div>
    </div>
  );
}

function FormsPanel({
  token,
  done,
  initial,
  open,
  setOpen,
  disabled,
  onSaved,
}: {
  token: string;
  done: boolean;
  initial: HealthValue;
  open: boolean;
  setOpen: (o: boolean) => void;
  disabled: boolean;
  onSaved: () => void;
}) {
  const [value, setValue] = useState<HealthValue>(initial);
  useEffect(() => {
    if (open) setValue(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const save = trpc.public.saveForms.useMutation({
    onSuccess: () => {
      toast.success("Health history saved");
      onSaved();
    },
    onError: e => toast.error(e.message),
  });

  return (
    <section className={cn("p-5 md:p-6", open ? "panel" : "panel-flat")}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Dot key={String(done)} tone={done ? "go" : "signal"} large className="press-in" />
          <div>
            <div className="text-[20px] font-semibold font-headline tracking-[-0.015em]">Health history</div>
            <div className="text-[17px] text-ink-2">{done ? "Done" : "Not done yet"}</div>
          </div>
        </div>
        {!open && !disabled && (
          <Key tone={done ? "grey" : "dark"} onClick={() => setOpen(true)} className="px-5 text-[17px]">
            {done ? "Review" : "Finish now"}
          </Key>
        )}
      </div>
      {open && (
        <div className="mt-6 step-in">
          <HealthForm value={value} onChange={setValue} />
          <div className="mt-6 grid grid-cols-[auto_1fr] gap-2.5">
            <Key tone="grey" onClick={() => setOpen(false)} className="px-5 text-[17px]">
              Close
            </Key>
            <Key
              tone="dark"
              disabled={!healthAnswered(value) || save.isPending}
              onClick={() => save.mutate({ token, health: value })}
              className="text-[17px]"
            >
              {save.isPending ? "Saving…" : healthAnswered(value) ? "Save" : "Tap what applies"}
            </Key>
          </div>
          <p className="mt-4 text-[16px] text-ink-3 leading-relaxed">{brand.privacy.hipaa}</p>
        </div>
      )}
    </section>
  );
}

function History({ events }: { events: StatusData["events"] }) {
  if (!events.length) return null;
  const tone = (k: string) => (k === "confirmed" || k === "forms" ? "go" : k === "cancelled" ? "off" : "signal");
  return (
    <section className="px-1">
      <h2 className="font-headline font-semibold text-[22px] tracking-[-0.02em] mb-3">History</h2>
      <ol className="flex flex-col">
        {events.map((e, i) => (
          <li key={e.id} className={cn("flex items-start justify-between gap-4 py-3.5", i > 0 && "border-t hair")}>
            <span className="flex items-start gap-3 text-[17px]">
              <Dot tone={tone(e.kind)} className={cn("mt-2", i > 0 && "opacity-50")} />
              <span>{e.detail}</span>
            </span>
            <span className="text-[16px] text-ink-3 tnum shrink-0 text-right">{formatStamp(e.createdAt)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

