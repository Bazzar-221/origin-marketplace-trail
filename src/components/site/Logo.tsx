import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-10 text-gold", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="13" r="8" />
      <circle cx="12" cy="32" r="8" />
      <circle cx="36" cy="32" r="8" />
      <path d="M24 21 L30 28 L24 35 L18 28 Z" />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[26px] font-semibold tracking-[0.08em]",
            inverted ? "text-primary-foreground" : "text-primary",
          )}
        >
          ORIGIN
        </span>
        <span
          className={cn(
            "mt-1 text-[10.5px] tracking-wide",
            inverted ? "text-primary-foreground/75" : "text-muted-foreground",
          )}
        >
          — Direct from Source —
        </span>
      </span>
    </span>
  );
}
