import { Dot, Key } from "@/components/braun";
import { trpc } from "@/lib/trpc";
import type { Outputs } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatDayShort, formatTime, weekdayShort } from "@shared/format";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

type Setup = Outputs["admin"]["setup"];
type Provider = Setup["providers"][number];
type Visit = Setup["visitTypes"][number];
type Plan = Setup["plans"][number];

const TIME_OPTIONS = Array.from({ length: (21 - 6) * 2 + 1 }, (_, i) => 6 * 60 + i * 30);
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function useSavedLabel() {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(t);
  }, [saved]);
  return [saved, () => setSaved(true)] as const;
}

function Toggle({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <Key tone="grey" on={on} onClick={onClick} className={cn("px-4 text-[16px]", className)} aria-pressed={on}>
      <Dot tone={on ? "go" : "off"} />
      {children}
    </Key>
  );
}

function Labeled({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-2", className)}>
      <span className="text-[16px] text-ink-2">{label}</span>
      {children}
    </label>
  );
}

export function SetupTab() {
  const q = trpc.admin.setup.useQuery();
  const [section, setSection] = useState<"providers" | "visits" | "plans">("providers");
  const d = q.data;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <h1 className="font-headline font-bold text-[30px] md:text-[42px] leading-[1.05] tracking-[-0.035em]">Setup</h1>
        <div className="panel-grey p-1.5 flex gap-1.5 w-full md:w-auto">
          {(
            [
              ["providers", "Providers"],
              ["visits", "Visits"],
              ["plans", "Insurance"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSection(k)}
              className={cn(
                "flex-1 md:flex-none min-h-[56px] px-4 md:px-5 rounded-[14px] text-[16px] md:text-[17px] font-medium flex items-center justify-center gap-2",
                section === k ? "key" : "text-graphite/70"
              )}
            >
              <Dot tone={section === k ? "signal" : "off"} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {!d ? (
        <div className="panel-flat h-[400px]" />
      ) : section === "providers" ? (
        <div className="flex flex-col gap-4">
          {d.providers.map(p => (
            <ProviderEditor key={p.id} provider={p} visits={d.visitTypes} />
          ))}
          <ProviderEditor key="new" visits={d.visitTypes} />
        </div>
      ) : section === "visits" ? (
        <div className="flex flex-col gap-4">
          {d.visitTypes.map(v => (
            <VisitEditor key={v.id} visit={v} />
          ))}
          <VisitEditor key="new" />
        </div>
      ) : (
        <PlansEditor plans={d.plans} />
      )}
    </div>
  );
}

/* ---------------- Providers ---------------- */

function ProviderEditor({ provider, visits }: { provider?: Provider; visits: Visit[] }) {
  const utils = trpc.useUtils();
  const isNew = !provider;
  const [open, setOpen] = useState(!isNew);
  const blank = {
    name: "",
    shortName: "",
    credential: "",
    role: "",
    visitTypeKeys: [] as string[],
    hours: [null, [480, 1020], [480, 1020], [480, 1020], [480, 1020], null, null] as Array<[number, number] | null>,
    timeOff: [] as string[],
    active: true,
  };
  const [f, setF] = useState(() =>
    provider
      ? {
          name: provider.name,
          shortName: provider.shortName,
          credential: provider.credential,
          role: provider.role,
          visitTypeKeys: provider.visitTypeKeys,
          hours: provider.hours,
          timeOff: provider.timeOff,
          active: provider.active,
        }
      : blank
  );
  const [offDate, setOffDate] = useState("");
  const [saved, markSaved] = useSavedLabel();
  const save = trpc.admin.saveProvider.useMutation({
    onSuccess: () => {
      markSaved();
      utils.admin.setup.invalidate();
      utils.admin.day.invalidate();
      if (isNew) {
        setF(blank);
        setOpen(false);
        toast.success("Provider added");
      }
    },
    onError: e => toast.error(e.message),
  });

  if (isNew && !open) {
    return (
      <Key tone="grey" onClick={() => setOpen(true)} className="self-start px-6 text-[17px]">
        Add provider
      </Key>
    );
  }

  const setHour = (wd: number, v: [number, number] | null) => setF({ ...f, hours: f.hours.map((h, i) => (i === wd ? v : h)) });

  return (
    <section className="panel-flat p-4 md:p-6 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-headline font-semibold text-[22px] tracking-[-0.02em] flex items-center gap-3">
          <Dot tone={f.active ? "go" : "off"} />
          {f.name || "New provider"}
        </h2>
        <Toggle on={f.active} onClick={() => setF({ ...f, active: !f.active })}>
          {f.active ? "Taking patients" : "Hidden"}
        </Toggle>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Labeled label="Full name">
          <input className="field" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} maxLength={120} />
        </Labeled>
        <Labeled label="Short name">
          <input className="field" value={f.shortName} onChange={e => setF({ ...f, shortName: e.target.value })} maxLength={60} />
        </Labeled>
        <Labeled label="Credential">
          <input className="field" value={f.credential} onChange={e => setF({ ...f, credential: e.target.value })} maxLength={40} />
        </Labeled>
        <Labeled label="Role">
          <input className="field" value={f.role} onChange={e => setF({ ...f, role: e.target.value })} maxLength={120} />
        </Labeled>
      </div>

      <div>
        <div className="text-[16px] text-ink-2 mb-2">Visits</div>
        <div className="flex flex-wrap gap-2">
          {visits.map(v => {
            const on = f.visitTypeKeys.includes(v.key);
            return (
              <Toggle
                key={v.key}
                on={on}
                onClick={() =>
                  setF({ ...f, visitTypeKeys: on ? f.visitTypeKeys.filter(k => k !== v.key) : [...f.visitTypeKeys, v.key] })
                }
              >
                {v.name}
              </Toggle>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[16px] text-ink-2 mb-2">Weekly hours</div>
        <div className="grid gap-2">
          {DAY_ORDER.map(wd => {
            const h = f.hours[wd];
            return (
              <div key={wd} className="grid grid-cols-[96px_1fr] sm:grid-cols-[110px_160px_160px] gap-2 items-center">
                <Toggle on={!!h} onClick={() => setHour(wd, h ? null : [480, 1020])} className="justify-start">
                  {weekdayShort(wd)}
                </Toggle>
                {h ? (
                  <div className="grid grid-cols-2 gap-2 sm:contents">
                    <select className="field tnum" value={h[0]} onChange={e => setHour(wd, [Number(e.target.value), h[1]])} aria-label={`${weekdayShort(wd)} start`}>
                      {TIME_OPTIONS.map(t => (
                        <option key={t} value={t}>
                          {formatTime(t)}
                        </option>
                      ))}
                    </select>
                    <select className="field tnum" value={h[1]} onChange={e => setHour(wd, [h[0], Number(e.target.value)])} aria-label={`${weekdayShort(wd)} end`}>
                      {TIME_OPTIONS.map(t => (
                        <option key={t} value={t}>
                          {formatTime(t)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-[16px] text-ink-3 px-2">Off</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[16px] text-ink-2 mb-2">Days off</div>
        <div className="flex flex-wrap gap-2 items-center">
          {f.timeOff
            .slice()
            .sort()
            .map(dte => (
              <Key key={dte} tone="grey" onClick={() => setF({ ...f, timeOff: f.timeOff.filter(x => x !== dte) })} className="px-4 text-[16px] tnum">
                {formatDayShort(dte)} <span className="text-ink-3">×</span>
              </Key>
            ))}
          <input type="date" className="field tnum !w-[190px]" value={offDate} onChange={e => setOffDate(e.target.value)} aria-label="Add a day off" />
          <Key
            tone="grey"
            disabled={!offDate || f.timeOff.includes(offDate)}
            onClick={() => {
              setF({ ...f, timeOff: [...f.timeOff, offDate] });
              setOffDate("");
            }}
            className="px-5 text-[16px]"
          >
            Add
          </Key>
        </div>
      </div>

      <div className="flex gap-2.5 justify-end">
        {isNew && (
          <Key tone="grey" onClick={() => setOpen(false)} className="px-5 text-[17px]">
            Cancel
          </Key>
        )}
        <Key
          tone="dark"
          disabled={save.isPending || !f.name.trim() || !f.shortName.trim()}
          onClick={() => save.mutate({ id: provider?.id, ...f })}
          className="px-8 text-[17px]"
        >
          {save.isPending ? "Saving…" : saved ? "Saved" : isNew ? "Add provider" : "Save"}
        </Key>
      </div>
    </section>
  );
}

/* ---------------- Visit types ---------------- */

function VisitEditor({ visit }: { visit?: Visit }) {
  const utils = trpc.useUtils();
  const isNew = !visit;
  const [open, setOpen] = useState(!isNew);
  const blank = { name: "", summary: "", durationMin: 60, price: "0", sameDay: false, active: true };
  const [f, setF] = useState(() =>
    visit
      ? {
          name: visit.name,
          summary: visit.summary,
          durationMin: visit.durationMin,
          price: String(visit.selfPayCents / 100),
          sameDay: visit.sameDay,
          active: visit.active,
        }
      : blank
  );
  const [saved, markSaved] = useSavedLabel();
  const save = trpc.admin.saveVisitType.useMutation({
    onSuccess: () => {
      markSaved();
      utils.admin.setup.invalidate();
      if (isNew) {
        setF(blank);
        setOpen(false);
        toast.success("Visit added. Turn it on for a provider under Providers.");
      }
    },
    onError: e => toast.error(e.message),
  });
  const cents = Math.round(Number(f.price.replace(/[^0-9.]/g, "")) * 100);

  if (isNew && !open) {
    return (
      <Key tone="grey" onClick={() => setOpen(true)} className="self-start px-6 text-[17px]">
        Add visit
      </Key>
    );
  }

  return (
    <section className="panel-flat p-4 md:p-6 grid gap-4">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_150px_140px] gap-3">
        <Labeled label="Visit name">
          <input className="field" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} maxLength={80} />
        </Labeled>
        <Labeled label="One line">
          <input className="field" value={f.summary} onChange={e => setF({ ...f, summary: e.target.value })} maxLength={160} />
        </Labeled>
        <Labeled label="Length">
          <select className="field tnum" value={f.durationMin} onChange={e => setF({ ...f, durationMin: Number(e.target.value) })}>
            {Array.from({ length: 12 }, (_, i) => (i + 1) * 15).map(m => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </Labeled>
        <Labeled label="No insurance ($)">
          <input className="field tnum" inputMode="decimal" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} />
        </Labeled>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 justify-between">
        <div className="flex flex-wrap gap-2">
          <Toggle on={f.sameDay} onClick={() => setF({ ...f, sameDay: !f.sameDay })}>
            Same day
          </Toggle>
          <Toggle on={f.active} onClick={() => setF({ ...f, active: !f.active })}>
            {f.active ? "Bookable" : "Hidden"}
          </Toggle>
        </div>
        <div className="flex gap-2.5">
          {isNew && (
            <Key tone="grey" onClick={() => setOpen(false)} className="px-5 text-[17px]">
              Cancel
            </Key>
          )}
          <Key
            tone="dark"
            disabled={save.isPending || !f.name.trim() || !Number.isFinite(cents)}
            onClick={() =>
              save.mutate({
                id: visit?.id,
                name: f.name,
                summary: f.summary,
                durationMin: f.durationMin,
                selfPayCents: Math.max(0, cents || 0),
                sameDay: f.sameDay,
                active: f.active,
              })
            }
            className="px-8 text-[17px]"
          >
            {save.isPending ? "Saving…" : saved ? "Saved" : isNew ? "Add visit" : "Save"}
          </Key>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Insurance plans ---------------- */

function PlansEditor({ plans }: { plans: Plan[] }) {
  const utils = trpc.useUtils();
  const [name, setName] = useState("");
  const add = trpc.admin.savePlan.useMutation({
    onSuccess: () => {
      setName("");
      utils.admin.setup.invalidate();
    },
    onError: e => toast.error(e.message),
  });
  return (
    <div className="panel-flat p-4 md:p-6 flex flex-col">
      {plans.map((p, i) => (
        <PlanRow key={p.id} plan={p} first={i === 0} />
      ))}
      <div className={cn("grid grid-cols-[1fr_auto] gap-2.5 pt-4", plans.length > 0 && "mt-2 border-t hair")}>
        <input className="field" placeholder="Add a plan" value={name} onChange={e => setName(e.target.value)} maxLength={120} />
        <Key tone="dark" disabled={!name.trim() || add.isPending} onClick={() => add.mutate({ name, active: true })} className="px-6 text-[17px]">
          Add
        </Key>
      </div>
    </div>
  );
}

function PlanRow({ plan, first }: { plan: Plan; first: boolean }) {
  const utils = trpc.useUtils();
  const [name, setName] = useState(plan.name);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  const save = trpc.admin.savePlan.useMutation({ onSuccess: () => utils.admin.setup.invalidate(), onError: e => toast.error(e.message) });
  const del = trpc.admin.deletePlan.useMutation({ onSuccess: () => utils.admin.setup.invalidate(), onError: e => toast.error(e.message) });
  const dirty = name.trim() !== plan.name;
  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-2.5 py-3", !first && "border-t hair")}>
      <input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={120} aria-label="Plan name" />
      <div className="grid grid-cols-3 sm:flex gap-2">
        <Toggle on={plan.active} onClick={() => save.mutate({ id: plan.id, name: plan.name, active: !plan.active })}>
          {plan.active ? "Listed" : "Hidden"}
        </Toggle>
        <Key tone={dirty ? "dark" : "grey"} disabled={!dirty || !name.trim() || save.isPending} onClick={() => save.mutate({ id: plan.id, name, active: plan.active })} className="px-5 text-[16px]">
          Save
        </Key>
        <Key data-armed={armed} onClick={() => (armed ? del.mutate({ id: plan.id }) : setArmed(true))} className="key-danger px-5 text-[16px]">
          {armed ? "Sure?" : "Delete"}
        </Key>
      </div>
    </div>
  );
}
