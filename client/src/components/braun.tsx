import { cn } from "@/lib/utils";
import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";

type Tone = "light" | "grey" | "dark" | "signal";

const toneClass = (tone: Tone) =>
  tone === "dark" ? "key-dark" : tone === "grey" ? "key-grey" : tone === "signal" ? "key-signal" : "";

export function Dot({ tone = "off", large, className }: { tone?: "off" | "signal" | "go"; large?: boolean; className?: string }) {
  return <span aria-hidden className={cn("dot", large && "dot-lg", className)} data-tone={tone} />;
}

type KeyProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: Tone;
  on?: boolean;
  children?: ReactNode;
};

/** A Braun-style key. `on` = pressed in (selected). */
export const Key = forwardRef<HTMLButtonElement, KeyProps>(function Key(
  { tone = "light", on, className, type = "button", children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      data-on={on ? "true" : undefined}
      aria-pressed={on === undefined ? undefined : on}
      className={cn("key", toneClass(tone), className)}
      {...rest}
    >
      {children}
    </button>
  );
});

type KeyLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: Tone };

export function KeyLink({ tone = "light", className, children, ...rest }: KeyLinkProps) {
  return (
    <a className={cn("key", toneClass(tone), className)} {...rest}>
      {children}
    </a>
  );
}

/** Small row of lights showing progress through steps. */
export function StepLights({ count, current }: { count: number; current: number }) {
  return (
    <div className="flex items-center gap-2" aria-label={`Step ${current + 1} of ${count}`}>
      {Array.from({ length: count }).map((_, i) => (
        <Dot key={i} tone={i < current ? "go" : i === current ? "signal" : "off"} />
      ))}
    </div>
  );
}

/** Two-position slide switch (Braun SK-style). */
export function Slide({
  value,
  onChange,
  left,
  right,
  label,
  className,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  left: string;
  right: string;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("panel-grey inline-flex p-1.5 gap-1.5 rounded-[18px]", className)}>
      {[
        { v: true, text: left },
        { v: false, text: right },
      ].map(opt => (
        <button
          key={opt.text}
          type="button"
          role="radio"
          aria-checked={value === opt.v}
          onClick={() => onChange(opt.v)}
          className={cn(
            "min-h-[56px] px-4 md:px-5 rounded-[13px] font-medium whitespace-nowrap transition-all duration-150 flex items-center gap-2.5",
            value === opt.v
              ? "key"
              : "text-graphite/70 hover:text-graphite"
          )}
        >
          <Dot tone={value === opt.v ? (opt.v ? "go" : "signal") : "off"} />
          {opt.text}
        </button>
      ))}
    </div>
  );
}
