import { Dot, KeyLink } from "@/components/braun";
import { SiteHeader } from "@/components/Site";
import { telHref } from "@/lib/contact";
import { brand } from "@shared/brand.config";
import { useEffect } from "react";
import { Link } from "wouter";

// Hosting answers this path with HTTP 404 while still serving the app.
const NOT_FOUND_PATH = "/404";

// Render for unknown routes and for items the server confirmed missing (e.g. `/r/:token`).
// The redirect is irreversible: never render while loading, on other errors, or before auth resolves.
export default function NotFound() {
  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    // Full-page navigation: a client-side route change sends no request, so no 404 status.
    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }
    return () => robots.remove();
  }, []);

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <SiteHeader nav={false} />
      <main className="wrap flex-1 flex items-start md:items-center pb-20 pt-4">
        <div className="panel w-full max-w-[560px] p-5 md:p-8">
          <div className="readout px-5 py-5 md:px-6 md:py-6">
            <div className="flex items-center gap-2.5 readout-label text-[16px]">
              <Dot tone="signal" />
              404
            </div>
            <div className="mt-2 font-headline font-semibold text-paper text-[30px] md:text-[38px] leading-[1.1] tracking-[-0.03em]">
              Nothing at this address.
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Link href="/book" className="key key-dark text-[18px]">
              Book a visit
            </Link>
            <KeyLink href={telHref()} className="text-[18px] tnum">
              Call {brand.contact.phoneDisplay}
            </KeyLink>
          </div>
        </div>
      </main>
    </div>
  );
}
