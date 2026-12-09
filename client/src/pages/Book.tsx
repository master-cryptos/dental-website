import { Dot, Key, Slide } from "@/components/braun";
import { emptyHealth, HealthForm, healthAnswered } from "@/components/HealthForm";
import { SiteHeader } from "@/components/Site";
import { TimePicker } from "@/components/TimePicker";
import { trpc } from "@/lib/trpc";
import type { Catalog, HealthValue, Slot } from "@/lib/types";
import { cn } from "@/lib/utils";
import { dayWord, shortWhen } from "@/lib/when";
import { brand } from "@shared/brand.config";
import { formatDuration, formatMoney, formatTime } from "@shared/format";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

type Coverage = "insurance" | "membership" | "self_pay";
type Person = { first: string; last: string; dob: string; phone: string; email: string; note: string };

const STEPS = [
  { key: "reason", tab: "Reason", title: "What brings you in?" },
  { key: "coverage", tab: "Insurance", title: "Dental insurance" },
  { key: "time", tab: "Time", title: "Pick a time" },
  { key: "you", tab: "You", title: "About you" },
  { key: "health", tab: "Health", title: "Health history" },
] as const;

const maskPhone = (raw: string) => {
  const d = raw.replace(/\D/g, "").replace(/^1/, "").slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};

const maskDob = (raw: string) => {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

/** "04/12/1990" → "1990-04-12" or null */
function dobToIso(text: string, today: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [, mm, dd, yyyy] = m;
  const y = Number(yyyy);
  const d = new Date(Date.UTC(y, Number(mm) - 1, Number(dd)));
  if (d.getUTCMonth() !== Number(mm) - 1 || d.getUTCDate() !== Number(dd)) return null;
  const iso = `${yyyy}-${mm}-${dd}`;
  if (y < 1900 || iso > today) return null;
  return iso;
}

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

function personErrors(p: Person, today: string) {
  return {
    first: !p.first.trim(),
    last: !p.last.trim(),
    dob: !dobToIso(p.dob, today),
    phone: p.phone.replace(/\D/g, "").length !== 10,
    email: !emailOk(p.email),
  };
}

export default function Book() {
  const [, navigate] = useLocation();
  const catQ = trpc.public.catalog.useQuery();
  const cat = catQ.data;

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const [step, setStep] = useState(0);
  const [visitKey, setVisitKey] = useState<string | null>(null);
  const [insured, setInsured] = useState<boolean | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [planId, setPlanId] = useState<number | "other" | null>(null);
  const [otherPlan, setOtherPlan] = useState("");
  const [memberId, setMemberId] = useState("");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [providerId, setProviderId] = useState<number | null>(null);
  const [person, setPerson] = useState<Person>({ first: "", last: "", dob: "", phone: "", email: "", note: "" });
  const [showErrors, setShowErrors] = useState(false);
  const [health, setHealth] = useState<HealthValue>(emptyHealth);
  const [ready, setReady] = useState(false);

  // Read ?visit=&date=&t=&p=&step=&coverage= once the catalog is in.
  useEffect(() => {
    if (!cat || ready) return;
    const v = params.get("visit");
    const visit = cat.visitTypes.find(x => x.key === v);
    let start = 0;
    if (visit) {
      setVisitKey(visit.key);
      start = 1;
      const date = params.get("date");
      const t = Number(params.get("t"));
      const p = Number(params.get("p"));
      if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(t) && p) setSlot({ date, t, providerId: p });
      if (params.get("step") === "time") start = 2;
    }
    if (params.get("coverage") === "membership") {
      setInsured(false);
      setCoverage("membership");
    }
    setStep(start);
    setReady(true);
  }, [cat, params, ready]);

  const visit = cat?.visitTypes.find(v => v.key === visitKey) ?? null;
  const visitProviders = useMemo(
    () => (cat && visitKey ? cat.providers.filter(p => p.visitTypeKeys.includes(visitKey)) : []),
    [cat, visitKey]
  );
  const avail = trpc.public.availability.useQuery(
    { visitKey: visitKey ?? "", providerId: null },
    { enabled: !!visitKey, refetchInterval: 60_000 }
  );

  // Drop a picked time that is no longer open.
  useEffect(() => {
    if (!slot || !avail.data) return;
    const day = avail.data.find(d => d.date === slot.date);
    const ok = day?.slots.some(s => s.t === slot.t && s.p.includes(slot.providerId));
    if (ok) return;
    setSlot(null);
    if (step > 2) {
      toast.error("That time was just taken. Pick another one.");
      setStep(2);
    }
  }, [avail.data, slot, step]);

  const today = cat?.today ?? "2000-01-01";
  const errs = personErrors(person, today);
  const personOk = !Object.values(errs).some(Boolean);

  const valid = [
    !!visit,
    coverage !== null && (coverage !== "insurance" || (planId !== null && (planId !== "other" || otherPlan.trim().length > 0))),
    !!slot,
    personOk,
    true,
  ];
  const reachable = (i: number) => i === step || valid.slice(0, i).every(Boolean) || i < step;

  const create = trpc.public.createBooking.useMutation({
    onSuccess: r => navigate(`/r/${r.token}?new=1`),
    onError: err => {
      toast.error(err.message);
      if (err.data?.code === "CONFLICT") {
        setSlot(null);
        setStep(2);
        avail.refetch();
      }
    },
  });

  const submit = () => {
    const open = valid.findIndex(ok => !ok);
    if (open !== -1 || !visit || !slot || !coverage) {
      setStep(open === -1 ? 2 : open);
      if (open === 3) setShowErrors(true);
      return;
    }
    const dob = dobToIso(person.dob, today);
    if (!dob) {
      setShowErrors(true);
      setStep(3);
      return;
    }
    create.mutate({
      visitKey: visit.key,
      providerId: slot.providerId,
      date: slot.date,
      startMin: slot.t,
      coverage,
      insurancePlanId: coverage === "insurance" && typeof planId === "number" ? planId : null,
      insuranceOther: coverage === "insurance" && planId === "other" ? otherPlan.trim() : null,
      memberId: coverage === "insurance" ? memberId.trim() || null : null,
      firstName: person.first.trim(),
      lastName: person.last.trim(),
      dob,
      phone: person.phone,
      email: person.email.trim(),
      note: person.note.trim() || null,
      health: healthAnswered(health) ? health : null,
    });
  };

  const goNext = () => {
    if (step === 3 && !personOk) {
      setShowErrors(true);
      return;
    }
    if (step === 4) return submit();
    const firstOpen = valid.findIndex((ok, i) => !ok && i !== step);
    const target = firstOpen === -1 ? 4 : firstOpen;
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    if (step === 0) navigate("/");
    else setStep(step - 1);
  };

  const nextLabel = (() => {
    if (step === 0) return visit ? "Continue" : "Pick a reason";
    if (step === 1) return valid[1] ? "Continue" : "Choose one";
    if (step === 2) return slot && cat ? `Take ${shortWhen(slot.date, slot.t, today)}` : "Pick a time";
    if (step === 3) return "Continue";
    if (create.isPending) return "Sending…";
    return healthAnswered(health) ? "Send request" : "Send, forms later";
  })();
  const nextDisabled = (step < 3 && !valid[step]) || create.isPending;

  const pickVisit = (key: string) => {
    if (key !== visitKey) {
      setSlot(null);
      setProviderId(null);
    }
    setVisitKey(key);
  };

  const provName = (id: number) => cat?.providers.find(p => p.id === id)?.shortName ?? "";
  const planName =
    coverage === "insurance"
      ? planId === "other"
        ? otherPlan.trim() || "Other plan"
        : cat?.plans.find(p => p.id === planId)?.name ?? null
      : coverage === "membership"
        ? brand.membership.name
        : coverage === "self_pay"
          ? "Pay per visit"
          : null;

  const money = (() => {
    if (!coverage || !visit) return null;
    if (coverage === "insurance") return brand.payment.insurance;
    if (coverage === "membership") return `${formatMoney(brand.membership.priceYear * 100)} a year. ${brand.payment.membership}`;
    return `${visit.selfPayCents ? formatMoney(visit.selfPayCents) : "Free"}. ${brand.payment.selfPay}`;
  })();

  const rows: Array<{ label: string; value: string | null; step: number }> = [
    { label: "Visit", value: visit ? `${visit.name} · ${formatDuration(visit.durationMin)}` : null, step: 0 },
    { label: "Coverage", value: planName, step: 1 },
    { label: "Time", value: slot ? `${dayWord(slot.date, today)} · ${formatTime(slot.t)} · ${provName(slot.providerId)}` : null, step: 2 },
    { label: "Patient", value: person.first.trim() ? `${person.first.trim()} ${person.last.trim()}`.trim() : null, step: 3 },
    { label: "Health", value: healthAnswered(health) ? "Done" : step === 4 ? "Later is fine" : null, step: 4 },
  ];

  const S = STEPS[step];

  return (
    <div className="min-h-screen bg-paper pb-[176px] lg:pb-20">
      <SiteHeader nav={false} />
      <div className="wrap">
        {/* Step selector */}
        <div className="hidden md:flex panel-grey p-1.5 gap-1.5 w-fit mb-8">
          {STEPS.map((s, i) => (
            <button
              key={s.key}
              type="button"
              disabled={!reachable(i)}
              onClick={() => setStep(i)}
              className={cn(
                "min-h-[56px] px-5 rounded-[14px] text-[17px] font-medium flex items-center gap-2.5 transition-colors",
                i === step ? "key" : "text-graphite/70 hover:text-graphite disabled:text-graphite/30 disabled:cursor-not-allowed"
              )}
            >
              <Dot tone={i === step ? "signal" : valid[i] && i !== 4 ? "go" : "off"} />
              {s.tab}
            </button>
          ))}
        </div>
        <div className="md:hidden flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {STEPS.map((s, i) => (
              <Dot key={s.key} tone={i === step ? "signal" : valid[i] && i !== 4 ? "go" : "off"} />
            ))}
          </div>
          <span className="text-[16px] text-ink-3 tnum">
            {step + 1} / {STEPS.length}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-8 lg:gap-12 items-start">
          <div className="panel p-4 md:p-8">
            <h1 className="font-headline font-bold text-[32px] md:text-[44px] leading-[1.05] tracking-[-0.035em] mb-6 md:mb-8">{S.title}</h1>

            <div key={S.key} className="step-in">
              {!cat && catQ.isError ? (
                <div className="panel-grey p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
                  <p className="text-[18px] text-ink-2">The schedule didn’t load.</p>
                  <Key tone="dark" onClick={() => catQ.refetch()} className="px-6 text-[18px]">
                    Try again
                  </Key>
                </div>
              ) : !cat ? (
                <div className="h-[360px]" />
              ) : step === 0 ? (
                <ReasonStep cat={cat} value={visitKey} onPick={pickVisit} />
              ) : step === 1 ? (
                <CoverageStep
                  cat={cat}
                  visitPrice={visit?.selfPayCents ?? 0}
                  insured={insured}
                  setInsured={v => {
                    setInsured(v);
                    setCoverage(v ? "insurance" : coverage === "self_pay" ? "self_pay" : "membership");
                  }}
                  coverage={coverage}
                  setCoverage={setCoverage}
                  planId={planId}
                  setPlanId={setPlanId}
                  otherPlan={otherPlan}
                  setOtherPlan={setOtherPlan}
                  memberId={memberId}
                  setMemberId={setMemberId}
                />
              ) : step === 2 ? (
                visit ? (
                  <TimePicker
                    days={avail.data}
                    loading={avail.isLoading}
                    providers={visitProviders}
                    providerId={providerId}
                    onProviderChange={setProviderId}
                    value={slot}
                    onChange={setSlot}
                  />
                ) : null
              ) : step === 3 ? (
                <PersonStep person={person} setPerson={setPerson} errs={showErrors ? errs : null} />
              ) : (
                <HealthForm value={health} onChange={setHealth} />
              )}
            </div>

            <div className="hidden lg:grid grid-cols-[auto_1fr] gap-3 mt-10">
              <Key tone="grey" onClick={goBack} className="px-6 text-[18px]">
                Back
              </Key>
              <Key tone="dark" disabled={nextDisabled} onClick={goNext} className="text-[18px] tnum">
                {nextLabel}
              </Key>
            </div>
          </div>

          {/* Summary readout (desktop) */}
          <aside className="hidden lg:block sticky top-8">
            <div className="readout p-6">
              {rows.map((r, i) => (
                <div key={r.label} className={cn("py-3.5", i > 0 && "border-t border-white/10")}>
                  <div className="flex items-center gap-2.5 readout-label text-[16px]">
                    <Dot tone={r.step === step ? "signal" : r.value ? "go" : "off"} className={cn(!r.value && r.step !== step && "opacity-30")} />
                    {r.label}
                  </div>
                  <div className={cn("mt-1 text-[18px] tnum", r.value ? "text-paper" : "readout-label opacity-50")}>{r.value ?? "—"}</div>
                </div>
              ))}
              {money && <div className="mt-2 pt-4 border-t border-white/10 readout-label text-[16px] leading-relaxed">{money}</div>}
            </div>
            {step >= 3 && <p className="mt-4 px-1 text-[16px] text-ink-3 leading-relaxed">{brand.privacy.hipaa}</p>}
          </aside>
        </div>
      </div>

      {/* Thumb bar (mobile + tablet) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t hair bg-[linear-gradient(180deg,#fbfaf7,#f1f0eb)] shadow-[0_-18px_40px_-24px_rgba(46,46,46,0.4)]">
        <div className="wrap pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
          <div className="readout px-4 py-2.5 mb-3 flex items-center justify-between gap-3 text-[16px] tnum">
            <span className="truncate text-paper">{visit ? visit.name : "Choose a visit"}</span>
            <span className="shrink-0 readout-label">{slot ? `${dayWord(slot.date, today)} ${formatTime(slot.t)}` : "—"}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2.5">
            <Key tone="grey" onClick={goBack} className="px-5 text-[17px]">
              Back
            </Key>
            <Key tone="dark" disabled={nextDisabled} onClick={goNext} className="text-[17px] tnum">
              {nextLabel}
            </Key>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Steps ---------------- */

function ReasonStep({ cat, value, onPick }: { cat: Catalog; value: string | null; onPick: (k: string) => void }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Reason for visit">
      {cat.visitTypes.map(v => {
        const on = v.key === value;
        return (
          <Key
            key={v.key}
            role="radio"
            aria-checked={on}
            on={on}
            onClick={() => onPick(v.key)}
            className="min-h-[120px] flex-col items-stretch justify-between gap-3 px-5 py-4 text-left whitespace-normal"
          >
            <span className="flex items-start justify-between gap-3">
              <span>
                <span className="block text-[19px] md:text-[20px] font-semibold font-headline tracking-[-0.015em]">{v.name}</span>
                <span className="block text-[16px] text-ink-2 font-normal mt-0.5">{v.summary}</span>
              </span>
              <Dot tone={on ? "signal" : "off"} className="mt-2" />
            </span>
            <span className="flex items-center justify-between text-[16px] text-ink-3 tnum">
              <span>{formatDuration(v.durationMin)}</span>
              <span>{v.selfPayCents ? formatMoney(v.selfPayCents) : "Free"}</span>
            </span>
          </Key>
        );
      })}
    </div>
  );
}

function CoverageStep(props: {
  cat: Catalog;
  visitPrice: number;
  insured: boolean | null;
  setInsured: (v: boolean) => void;
  coverage: Coverage | null;
  setCoverage: (c: Coverage) => void;
  planId: number | "other" | null;
  setPlanId: (p: number | "other") => void;
  otherPlan: string;
  setOtherPlan: (s: string) => void;
  memberId: string;
  setMemberId: (s: string) => void;
}) {
  const { cat, insured, coverage, planId } = props;
  const m = brand.membership;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex">
        {insured === null ? (
          <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto">
            <Key onClick={() => props.setInsured(true)} className="text-[17px] px-5">
              <Dot />I have insurance
            </Key>
            <Key onClick={() => props.setInsured(false)} className="text-[17px] px-5">
              <Dot />
              No insurance
            </Key>
          </div>
        ) : (
          <Slide label="Insurance" value={insured} onChange={props.setInsured} left="I have insurance" right="No insurance" />
        )}
      </div>

      {insured === true && (
        <div className="step-in flex flex-col gap-5">
          <div className="grid sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Plan">
            {cat.plans.map(p => (
              <Key
                key={p.id}
                role="radio"
                aria-checked={planId === p.id}
                on={planId === p.id}
                onClick={() => props.setPlanId(p.id)}
                className="justify-start px-4 text-[16px] md:text-[17px] whitespace-normal text-left"
              >
                <Dot tone={planId === p.id ? "signal" : "off"} />
                {p.name}
              </Key>
            ))}
            <Key
              tone="grey"
              role="radio"
              aria-checked={planId === "other"}
              on={planId === "other"}
              onClick={() => props.setPlanId("other")}
              className="justify-start px-4 text-[16px] md:text-[17px]"
            >
              <Dot tone={planId === "other" ? "signal" : "off"} />
              Other plan
            </Key>
          </div>
          {planId !== null && (
            <div className="grid sm:grid-cols-2 gap-4 step-in">
              {planId === "other" && (
                <Field label="Plan name">
                  <input className="field" value={props.otherPlan} maxLength={120} onChange={e => props.setOtherPlan(e.target.value)} placeholder="Name on your card" autoFocus />
                </Field>
              )}
              <Field label="Member ID (optional)">
                <input className="field tnum" value={props.memberId} maxLength={64} onChange={e => props.setMemberId(e.target.value)} placeholder="On your card" />
              </Field>
            </div>
          )}
        </div>
      )}

      {insured === false && (
        <div className="step-in grid md:grid-cols-2 gap-3" role="radiogroup" aria-label="Without insurance">
          <Key
            role="radio"
            aria-checked={coverage === "membership"}
            on={coverage === "membership"}
            onClick={() => props.setCoverage("membership")}
            className="flex-col items-stretch justify-start gap-4 p-5 text-left whitespace-normal"
          >
            <span className="flex items-center justify-between">
              <span className="text-[19px] font-semibold font-headline">{m.name}</span>
              <Dot tone={coverage === "membership" ? "signal" : "off"} />
            </span>
            <span className="font-headline tnum text-[40px] font-semibold leading-none tracking-[-0.03em]">
              {formatMoney(m.priceYear * 100)}
              <span className="text-[17px] font-sans font-normal text-ink-2 tracking-normal"> a year</span>
            </span>
            <span className="flex flex-col gap-1.5 text-[16px] font-normal text-ink-2">
              {m.includes.map(line => (
                <span key={line}>{line}</span>
              ))}
              <span>
                Kids under {m.childAge}: {formatMoney(m.childPriceYear * 100)}
              </span>
            </span>
          </Key>
          <Key
            role="radio"
            aria-checked={coverage === "self_pay"}
            on={coverage === "self_pay"}
            onClick={() => props.setCoverage("self_pay")}
            className="flex-col items-stretch justify-start gap-4 p-5 text-left whitespace-normal"
          >
            <span className="flex items-center justify-between">
              <span className="text-[19px] font-semibold font-headline">Pay per visit</span>
              <Dot tone={coverage === "self_pay" ? "signal" : "off"} />
            </span>
            <span className="font-headline tnum text-[40px] font-semibold leading-none tracking-[-0.03em]">
              {props.visitPrice ? formatMoney(props.visitPrice) : "Free"}
            </span>
            <span className="text-[16px] font-normal text-ink-2">{brand.payment.selfPay}</span>
          </Key>
        </div>
      )}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string | false | null; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-[16px] md:text-[17px] text-ink-2">{label}</span>
      {children}
      {error && <span className="text-[16px] text-signal">{error}</span>}
    </label>
  );
}

function PersonStep({
  person,
  setPerson,
  errs,
}: {
  person: Person;
  setPerson: (p: Person) => void;
  errs: ReturnType<typeof personErrors> | null;
}) {
  const set = (k: keyof Person) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const v = e.target.value;
    setPerson({ ...person, [k]: k === "phone" ? maskPhone(v) : k === "dob" ? maskDob(v) : v });
  };
  return (
    <div className="grid sm:grid-cols-2 gap-4 md:gap-5">
      <Field label="First name" error={errs?.first && "Add your first name"}>
        <input className="field" autoComplete="given-name" value={person.first} onChange={set("first")} aria-invalid={!!errs?.first} maxLength={80} />
      </Field>
      <Field label="Last name" error={errs?.last && "Add your last name"}>
        <input className="field" autoComplete="family-name" value={person.last} onChange={set("last")} aria-invalid={!!errs?.last} maxLength={80} />
      </Field>
      <Field label="Date of birth" error={errs?.dob && "Use MM/DD/YYYY"}>
        <input className="field tnum" inputMode="numeric" autoComplete="bday" placeholder="MM/DD/YYYY" value={person.dob} onChange={set("dob")} aria-invalid={!!errs?.dob} />
      </Field>
      <Field label="Mobile phone" error={errs?.phone && "10-digit number"}>
        <input className="field tnum" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(555) 010-0142" value={person.phone} onChange={set("phone")} aria-invalid={!!errs?.phone} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Email" error={errs?.email && "Check your email"}>
          <input className="field" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={person.email} onChange={set("email")} aria-invalid={!!errs?.email} maxLength={320} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Anything we should know? (optional)">
          <textarea className="field min-h-[96px] resize-y" value={person.note} onChange={set("note")} maxLength={1000} />
        </Field>
      </div>
    </div>
  );
}
