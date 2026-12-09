import { useAuth } from "@/_core/hooks/useAuth";
import { Dot, Key } from "@/components/braun";
import { Wordmark } from "@/components/Site";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { RequestsTab } from "./RequestsTab";
import { ScheduleTab } from "./ScheduleTab";
import { SetupTab } from "./SetupTab";

type Tab = "schedule" | "requests" | "setup";

export default function Admin() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-paper">
        <div className="wrap h-[88px] flex items-center">
          <Wordmark />
        </div>
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-paper flex flex-col">
        <div className="wrap h-[88px] md:h-[104px] flex items-center">
          <Wordmark />
        </div>
        <div className="wrap flex-1 flex items-start md:items-center justify-center pb-20">
          <div className="panel w-full max-w-[520px] p-6 md:p-8">
            <div className="flex items-center gap-3 text-[17px] text-ink-2">
              <Dot tone={user ? "signal" : "off"} large />
              {user ? `Signed in as ${user.name || user.email || "guest"}` : "Signed out"}
            </div>
            <h1 className="mt-4 font-headline font-bold text-[34px] md:text-[42px] leading-[1.05] tracking-[-0.035em]">
              {user ? "This account can’t open the office dashboard." : "Office dashboard"}
            </h1>
            <div className="mt-8 grid gap-2.5">
              {user ? (
                <Key tone="grey" onClick={() => logout()} className="text-[18px]">
                  Sign out
                </Key>
              ) : (
                <Key tone="dark" onClick={() => startLogin()} className="text-[18px]">
                  Sign in
                </Key>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <Dashboard name={user.name || user.email || "Owner"} onLogout={() => logout()} />;
}

function Dashboard({ name, onLogout }: { name: string; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    return t === "requests" || t === "setup" ? t : "schedule";
  });
  const [openId, setOpenId] = useState<number | null>(null);
  const requests = trpc.admin.requests.useQuery(undefined, { refetchInterval: 20_000 });
  const waiting = requests.data?.bookings.length ?? 0;

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: "schedule", label: "Schedule" },
    { key: "requests", label: "Requests" },
    { key: "setup", label: "Setup" },
  ];

  return (
    <div className="min-h-screen bg-paper pb-[96px] md:pb-12">
      <header className="wrap flex items-center justify-between gap-4 h-[88px] md:h-[104px]">
        <Wordmark />
        <nav className="hidden md:flex panel-grey p-1.5 gap-1.5" aria-label="Dashboard">
          {tabs.map(t => (
            <TabButton key={t.key} on={tab === t.key} onClick={() => setTab(t.key)} label={t.label} count={t.key === "requests" ? waiting : 0} />
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="hidden lg:block text-[17px] text-ink-2 max-w-[180px] truncate">{name}</span>
          <Key tone="grey" onClick={onLogout} className="px-4 text-[16px]">
            Sign out
          </Key>
        </div>
      </header>

      <main className="wrap">
        {tab === "schedule" && <ScheduleTab openId={openId} setOpenId={setOpenId} />}
        {tab === "requests" && <RequestsTab openId={openId} setOpenId={setOpenId} />}
        {tab === "setup" && <SetupTab />}
      </main>

      {/* Mobile tab bar */}
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t hair bg-[linear-gradient(180deg,#fbfaf7,#f1f0eb)] shadow-[0_-18px_40px_-24px_rgba(46,46,46,0.4)]"
        aria-label="Dashboard"
      >
        <div className="wrap py-3 pb-[max(12px,env(safe-area-inset-bottom))] grid grid-cols-3 gap-2">
          {tabs.map(t => (
            <Key key={t.key} on={tab === t.key} onClick={() => setTab(t.key)} className="px-2 text-[16px]">
              <Dot tone={tab === t.key ? "signal" : t.key === "requests" && waiting ? "signal" : "off"} className={cn(tab !== t.key && "opacity-60")} />
              {t.label}
              {t.key === "requests" && waiting > 0 && <span className="tnum text-ink-2">{waiting}</span>}
            </Key>
          ))}
        </div>
      </nav>
    </div>
  );
}

function TabButton({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-[56px] px-5 rounded-[14px] text-[17px] font-medium flex items-center gap-2.5 transition-colors",
        on ? "key" : "text-graphite/70 hover:text-graphite"
      )}
    >
      <Dot tone={on ? "signal" : "off"} />
      {label}
      {count > 0 && <span className="tnum min-w-[28px] h-[28px] px-2 rounded-full bg-graphite text-paper text-[16px] flex items-center justify-center">{count}</span>}
    </button>
  );
}
