import { Dot, Key } from "@/components/braun";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { dayWord } from "@/lib/when";
import { brand } from "@shared/brand.config";
import { formatDuration, formatStamp, formatTime, officeNow } from "@shared/format";
import { toast } from "sonner";
import { BookingDrawer, useAdminRefresh } from "./BookingDrawer";

export function RequestsTab({ openId, setOpenId }: { openId: number | null; setOpenId: (id: number | null) => void }) {
  const q = trpc.admin.requests.useQuery(undefined, { refetchInterval: 20_000 });
  const refresh = useAdminRefresh();
  const confirm = trpc.admin.confirm.useMutation({
    onSuccess: () => {
      toast.success("Confirmed");
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const rows = q.data?.bookings ?? [];
  const visitName = (id: number) => q.data?.visitTypes.find(v => v.id === id)?.name ?? "Visit";
  const prov = (id: number) => q.data?.providers.find(p => p.id === id)?.shortName ?? "";
  const today = officeNow().date;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-headline font-bold text-[30px] md:text-[42px] leading-[1.05] tracking-[-0.035em] flex items-center gap-4">
        Requests
        <span className="tnum text-ink-3 font-semibold">{q.data ? rows.length : ""}</span>
      </h1>

      {q.data && rows.length === 0 && (
        <div className="panel-flat p-6 md:p-8 flex items-center gap-3 text-[18px]">
          <Dot tone="go" large /> All requests are confirmed.
        </div>
      )}

      <div className="flex flex-col gap-3">
        {rows.map(b => (
          <div key={b.id} className="panel-flat p-4 md:p-5 grid grid-cols-1 md:grid-cols-[190px_minmax(0,1fr)_auto] gap-4 md:gap-6 items-center">
            <div className="readout px-4 py-3 tnum">
              <div className="readout-label text-[16px]">{dayWord(b.date, today)}</div>
              <div className="font-headline text-[26px] font-semibold leading-tight">{formatTime(b.startMin)}</div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 text-[19px] font-semibold font-headline tracking-[-0.015em]">
                <Dot tone="signal" />
                <span className="truncate">
                  {b.firstName} {b.lastName}
                </span>
              </div>
              <div className="text-[17px] text-ink-2 mt-0.5">
                {visitName(b.visitTypeId)} · {formatDuration(b.durationMin)} · {prov(b.providerId)}
              </div>
              <div className="text-[16px] text-ink-3 mt-1 flex flex-wrap gap-x-4">
                <span>
                  {b.coverage === "insurance" ? b.insuranceName : b.coverage === "membership" ? brand.membership.name : "Pay per visit"}
                </span>
                <span className={cn(b.formsDone ? "text-go" : "")}>{b.formsDone ? "Forms done" : "Forms not done"}</span>
                <span className="tnum">Sent {formatStamp(b.createdAt)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 md:flex gap-2.5">
              <Key tone="grey" onClick={() => setOpenId(b.id)} className="px-5 text-[17px]">
                Open
              </Key>
              <Key
                tone="dark"
                disabled={confirm.isPending && confirm.variables?.id === b.id}
                onClick={() => confirm.mutate({ id: b.id })}
                className="px-6 text-[17px]"
              >
                Confirm
              </Key>
            </div>
          </div>
        ))}
      </div>

      <BookingDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
