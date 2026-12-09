import { Dot, Key, KeyLink } from "@/components/braun";
import { TimePicker } from "@/components/TimePicker";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { trpc } from "@/lib/trpc";
import type { Slot } from "@/lib/types";
import { cn } from "@/lib/utils";
import { shortWhen } from "@/lib/when";
import { brand } from "@shared/brand.config";
import { formatDayLong, formatDob, formatDuration, formatPhone, formatStamp, formatTime, officeNow } from "@shared/format";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const conditionLabel = (key: string) => brand.healthQuestions.find(q => q.key === key)?.label ?? key;

function ageOf(dob: string, today: string) {
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export function useAdminRefresh() {
  const utils = trpc.useUtils();
  return () => {
    utils.admin.day.invalidate();
    utils.admin.requests.invalidate();
    utils.admin.booking.invalidate();
    utils.admin.availability.invalidate();
  };
}

export function BookingDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  return (
    <Sheet open={id !== null} onOpenChange={o => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[560px] bg-paper border-l hair p-0 overflow-y-auto [&>button:last-child]:hidden"
      >
        <SheetTitle className="sr-only">Booking</SheetTitle>
        <SheetDescription className="sr-only">Booking details and actions</SheetDescription>
        {id !== null && <DrawerBody id={id} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function DrawerBody({ id, onClose }: { id: number; onClose: () => void }) {
  const refresh = useAdminRefresh();
  const q = trpc.admin.booking.useQuery({ id });
  const { data: setup } = trpc.admin.setup.useQuery();
  const [moving, setMoving] = useState(false);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const confirm = trpc.admin.confirm.useMutation({ onSuccess: refresh, onError: e => toast.error(e.message) });
  const cancel = trpc.admin.cancel.useMutation({
    onSuccess: () => {
      setArmed(false);
      refresh();
    },
    onError: e => toast.error(e.message),
  });

  const d = q.data;
  const today = officeNow().date;

  return (
    <div className="flex flex-col min-h-full">
      <div className="sticky top-0 z-10 bg-paper/95 backdrop-blur border-b hair px-5 md:px-7 h-[80px] flex items-center justify-between gap-4">
        {d ? (
          <span className="flex items-center gap-3 text-[17px]">
            <Dot tone={d.booking.status === "confirmed" ? "go" : d.booking.status === "requested" ? "signal" : "off"} large />
            <span className="capitalize">{d.booking.status}</span>
            <span className="text-ink-3 tnum">{d.booking.code}</span>
          </span>
        ) : (
          <span />
        )}
        <Key tone="grey" onClick={onClose} className="px-5 text-[16px]">
          Close
        </Key>
      </div>

      {!d ? (
        <div className="p-7 h-[400px]" />
      ) : (
        <div className="px-5 md:px-7 py-6 flex flex-col gap-6">
          <div>
            <h2 className="font-headline font-bold text-[30px] md:text-[34px] leading-tight tracking-[-0.03em]">
              {d.booking.firstName} {d.booking.lastName}
            </h2>
            <div className="mt-1 text-[17px] text-ink-2 tnum">
              Born {formatDob(d.booking.dob)} · {ageOf(d.booking.dob, today)} yrs
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[17px] tnum">
              <a className="underline underline-offset-4 decoration-graphite/30" href={`tel:+1${d.booking.phone}`}>
                {formatPhone(d.booking.phone)}
              </a>
              <a className="underline underline-offset-4 decoration-graphite/30 break-all" href={`mailto:${d.booking.email}`}>
                {d.booking.email}
              </a>
            </div>
          </div>

          <div className={cn("readout px-5 py-5", d.booking.status === "cancelled" && "opacity-60")}>
            <div className="readout-label text-[16px]">{formatDayLong(d.booking.date)}</div>
            <div className="font-headline tnum text-[40px] font-semibold leading-none tracking-[-0.03em] mt-1">
              {formatTime(d.booking.startMin)}
              <span className="readout-label text-[18px] font-normal tracking-normal"> – {formatTime(d.booking.startMin + d.booking.durationMin)}</span>
            </div>
            <div className="mt-3 pt-3 border-t border-white/10 text-[16px] flex flex-wrap justify-between gap-x-4">
              <span>
                {d.visit?.name} · {formatDuration(d.booking.durationMin)}
              </span>
              <span className="readout-label">{d.provider?.name}</span>
            </div>
          </div>

          {d.booking.status !== "cancelled" && !moving && (
            <div className="grid grid-cols-2 gap-2.5">
              {d.booking.status === "requested" && (
                <Key tone="dark" disabled={confirm.isPending} onClick={() => confirm.mutate({ id })} className="col-span-2 text-[17px]">
                  {confirm.isPending ? "Confirming…" : "Confirm"}
                </Key>
              )}
              <Key tone="grey" onClick={() => setMoving(true)} className="text-[17px]">
                Move
              </Key>
              <Key
                data-armed={armed}
                disabled={cancel.isPending}
                onClick={() => (armed ? cancel.mutate({ id }) : setArmed(true))}
                className="key-danger text-[17px]"
              >
                {armed ? "Tap again" : "Cancel"}
              </Key>
            </div>
          )}

          {moving && d.visit && (
            <MovePanel
              id={id}
              providers={(setup?.providers ?? []).filter(p => p.active && p.visitTypeKeys.includes(d.visit!.key))}
              onDone={() => {
                setMoving(false);
                refresh();
              }}
              onCancel={() => setMoving(false)}
            />
          )}

          <PatientMessage booking={d.booking} visitName={d.visit?.name ?? "visit"} />

          <InfoBlock title="Coverage">
            <div className="text-[18px]">
              {d.booking.coverage === "insurance"
                ? d.booking.insuranceName
                : d.booking.coverage === "membership"
                  ? `${brand.membership.name} (sign up at the desk)`
                  : "Pay per visit"}
            </div>
            {d.booking.memberId && <div className="text-[17px] text-ink-2 tnum">Member ID {d.booking.memberId}</div>}
          </InfoBlock>

          <InfoBlock title="Health history">
            {d.booking.formsDone && d.booking.health ? (
              <div className="flex flex-col gap-1.5 text-[17px]">
                {d.booking.health.none ? (
                  <span className="flex items-center gap-2.5">
                    <Dot tone="go" /> None of the listed conditions
                  </span>
                ) : (
                  d.booking.health.conditions.map(c => (
                    <span key={c} className="flex items-center gap-2.5">
                      <Dot tone="signal" /> {conditionLabel(c)}
                    </span>
                  ))
                )}
                {d.booking.health.medications && <span className="text-ink-2">Medications: {d.booking.health.medications}</span>}
              </div>
            ) : (
              <span className="flex items-center gap-2.5 text-[17px] text-ink-2">
                <Dot /> Not done yet
              </span>
            )}
          </InfoBlock>

          {d.booking.note && (
            <InfoBlock title="Note">
              <p className="text-[17px] whitespace-pre-wrap">{d.booking.note}</p>
            </InfoBlock>
          )}

          <InfoBlock title="History">
            <ol className="flex flex-col">
              {d.events.map((e, i) => (
                <li key={e.id} className={cn("flex justify-between gap-4 py-2.5 text-[16px]", i > 0 && "border-t hair")}>
                  <span>{e.detail}</span>
                  <span className="text-ink-3 tnum shrink-0">{formatStamp(e.createdAt)}</span>
                </li>
              ))}
            </ol>
          </InfoBlock>
        </div>
      )}
    </div>
  );
}

function InfoBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t hair pt-5">
      <div className="text-[16px] text-ink-3 mb-2">{title}</div>
      {children}
    </section>
  );
}

function PatientMessage({
  booking,
  visitName,
}: {
  booking: { firstName: string; phone: string; email: string; token: string; status: string; date: string; startMin: number; code: string };
  visitName: string;
}) {
  const link = `${window.location.origin}/r/${booking.token}`;
  const when = `${formatDayLong(booking.date)} at ${formatTime(booking.startMin)}`;
  const text =
    booking.status === "confirmed"
      ? `Hi ${booking.firstName}, your ${visitName.toLowerCase()} at ${brand.name} is confirmed for ${when}. Details and changes: ${link}`
      : booking.status === "cancelled"
        ? `Hi ${booking.firstName}, your ${visitName.toLowerCase()} on ${when} is cancelled. Book a new time: ${window.location.origin}/book`
        : `Hi ${booking.firstName}, about your ${visitName.toLowerCase()} request for ${when}: `;
  const digits = booking.phone.replace(/\D/g, "");
  return (
    <InfoBlock title="Message the patient">
      <div className="grid grid-cols-3 gap-2.5">
        <KeyLink href={`sms:+1${digits}?&body=${encodeURIComponent(text)}`} className="text-[16px] px-2">
          Text
        </KeyLink>
        <KeyLink href={`https://wa.me/1${digits}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="text-[16px] px-2">
          WhatsApp
        </KeyLink>
        <KeyLink
          href={`mailto:${booking.email}?subject=${encodeURIComponent(`${brand.name} · ${booking.code}`)}&body=${encodeURIComponent(text)}`}
          className="text-[16px] px-2"
        >
          Email
        </KeyLink>
      </div>
    </InfoBlock>
  );
}

function MovePanel({
  id,
  providers,
  onDone,
  onCancel,
}: {
  id: number;
  providers: Array<{ id: number; shortName: string }>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const avail = trpc.admin.availability.useQuery({ id, providerId: null });
  const [providerId, setProviderId] = useState<number | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const today = officeNow().date;
  const move = trpc.admin.move.useMutation({
    onSuccess: () => {
      toast.success("Moved and confirmed");
      onDone();
    },
    onError: e => {
      toast.error(e.message);
      setSlot(null);
      avail.refetch();
    },
  });
  return (
    <div className="panel p-4 md:p-5 step-in">
      <TimePicker
        days={avail.data}
        loading={avail.isLoading}
        providers={providers}
        providerId={providerId}
        onProviderChange={setProviderId}
        value={slot}
        onChange={setSlot}
      />
      <div className="mt-5 grid grid-cols-[auto_1fr] gap-2.5">
        <Key tone="grey" onClick={onCancel} className="px-5 text-[17px]">
          Back
        </Key>
        <Key
          tone="dark"
          disabled={!slot || move.isPending}
          onClick={() => slot && move.mutate({ id, date: slot.date, startMin: slot.t, providerId: slot.providerId })}
          className="text-[17px] tnum"
        >
          {move.isPending ? "Moving…" : slot ? `Move to ${shortWhen(slot.date, slot.t, today)}` : "Pick a time"}
        </Key>
      </div>
    </div>
  );
}
