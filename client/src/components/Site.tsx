import { brand } from "@shared/brand.config";
import { Link } from "wouter";
import { KeyLink } from "./braun";
import { addressLine, telHref } from "@/lib/contact";
import { cn } from "@/lib/utils";

export function Wordmark({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3 min-h-[56px]" aria-label={brand.name}>
      <img src={brand.logo.mark} alt="" width={40} height={40} className="h-10 w-10 drop-shadow-[0_2px_3px_rgba(0,0,0,0.18)]" />
      <span className="flex flex-col leading-none">
        <span className="font-headline font-bold text-[22px] tracking-[-0.03em] text-graphite">{brand.wordmark}</span>
        {!compact && (
          <span className="mt-1 text-[16px] font-medium text-ink-3 tracking-[0.01em]">{brand.wordmarkSuffix}</span>
        )}
      </span>
    </Link>
  );
}

export function SiteHeader({ nav = true, wide = false }: { nav?: boolean; wide?: boolean }) {
  return (
    <header className={cn(wide ? "hero-wrap" : "wrap", "relative flex items-center justify-between h-[88px] md:h-[104px]")}>
      <Wordmark />
      <div className="flex items-center gap-2 md:gap-8">
        {nav && (
          <nav className={cn("hidden lg:flex items-center gap-8 text-[18px]", wide ? "text-graphite font-medium" : "text-ink-2")}>
            <a href="/#visits" className="min-h-[56px] inline-flex items-center hover:text-graphite">Visits</a>
            <a href="/#insurance" className="min-h-[56px] inline-flex items-center hover:text-graphite">Insurance</a>
            <a href="/#office" className="min-h-[56px] inline-flex items-center hover:text-graphite">Office</a>
          </nav>
        )}
        <KeyLink href={telHref()} tone="grey" className="px-4 md:px-5 text-[16px] md:text-[18px] tnum">
          <span className="md:hidden">Call</span>
          <span className="hidden md:inline">{brand.contact.phoneDisplay}</span>
        </KeyLink>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="wrap pb-12 pt-10">
      <div className="border-t hair pt-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5 text-[16px] text-ink-2">
        <span>
          {brand.name} · {addressLine()}
        </span>
        <span className="flex flex-wrap items-center gap-x-6 gap-y-0">
          <Link href="/privacy" className="min-h-[56px] inline-flex items-center hover:text-graphite underline-offset-4 hover:underline">Privacy & HIPAA</Link>
          <a href={brand.social.instagram} target="_blank" rel="noreferrer" className="min-h-[56px] inline-flex items-center hover:text-graphite">Instagram</a>
          <a href={brand.social.facebook} target="_blank" rel="noreferrer" className="min-h-[56px] inline-flex items-center hover:text-graphite">Facebook</a>
          <Link href="/admin" className="min-h-[56px] inline-flex items-center hover:text-graphite">Office login</Link>
        </span>
      </div>
    </footer>
  );
}
