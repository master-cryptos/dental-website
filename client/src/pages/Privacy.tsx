import { Dot, KeyLink } from "@/components/braun";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { mailHref, telHref } from "@/lib/contact";
import { brand } from "@shared/brand.config";

export default function Privacy() {
  const sections: Array<{ title: string; body: string }> = [
    {
      title: "What we collect",
      body: `When you book, we keep your name, date of birth, phone, email, insurance plan and member ID, the visit you picked and the health questions you answer. Nothing else.`,
    },
    {
      title: "How we use it",
      body: `Only to schedule and treat you: confirming your time, checking your coverage before the visit and preparing your dentist or hygienist. We never sell it and never use it for ads.`,
    },
    {
      title: "Who sees it",
      body: `${brand.name}'s front desk and care team. Your private status link shows your visit to anyone who has the link, so keep it to yourself.`,
    },
    {
      title: "Your rights",
      body: `You can ask for a copy of your information, ask us to correct it, or ask who we shared it with. Call or email the front desk and we answer within 30 days.`,
    },
  ];
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader nav={false} />
      <main className="wrap pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] gap-8 lg:gap-14 items-start">
          <div className="flex flex-col gap-6 lg:sticky lg:top-8">
            <h1 className="font-headline font-bold text-[40px] md:text-[56px] leading-[1.02] tracking-[-0.04em]">Privacy & HIPAA</h1>
            <div className="readout p-5 md:p-6 flex gap-4">
              <Dot tone="go" large className="mt-1.5" />
              <p className="text-[18px] md:text-[19px] leading-relaxed text-paper">{brand.privacy.hipaa}</p>
            </div>
            <p className="text-[16px] text-ink-3">Updated {brand.privacy.lastUpdated}</p>
          </div>
          <div className="panel-flat p-5 md:p-8">
            {sections.map((s, i) => (
              <section key={s.title} className={i > 0 ? "border-t hair pt-6 mt-6" : ""}>
                <h2 className="font-headline font-semibold text-[22px] md:text-[24px] tracking-[-0.02em]">{s.title}</h2>
                <p className="mt-2 text-[17px] md:text-[18px] leading-relaxed text-ink-2">{s.body}</p>
              </section>
            ))}
            <div className="border-t hair pt-6 mt-6 grid grid-cols-2 gap-2.5">
              <KeyLink href={telHref()} tone="grey" className="text-[17px] tnum">
                {brand.contact.phoneDisplay}
              </KeyLink>
              <KeyLink href={mailHref("Privacy request")} tone="grey" className="text-[17px]">
                Email us
              </KeyLink>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
