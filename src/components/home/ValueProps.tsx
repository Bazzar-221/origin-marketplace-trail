import { BadgeCheck, Handshake, MessageSquareText, Plane } from "lucide-react";
import { Link } from "@tanstack/react-router";

const values = [
  {
    icon: BadgeCheck,
    title: "Verified Origin",
    note: "Check maker and origin details",
    to: "/verify-origin",
    hash: undefined,
  },
  {
    icon: MessageSquareText,
    title: "Buyer Support",
    note: "Shipping, returns and common questions",
    to: "/help",
    hash: undefined,
  },
  {
    icon: Plane,
    title: "Worldwide Shipping",
    note: "View your cart and shipping details",
    to: "/cart",
    hash: undefined,
  },
  {
    icon: Handshake,
    title: "Support Local Artisans",
    note: "Meet the people behind the craft",
    to: "/maker-stories",
    hash: undefined,
  },
] as const;

export function ValueProps() {
  return (
    <section
      aria-label="ORIGIN marketplace commitments"
      className="border-y border-border bg-cream px-3 py-4 sm:px-5"
    >
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:divide-x sm:divide-border">
        {values.map((v) => (
          <li key={v.title} className="sm:px-3">
            <Link
              to={v.to}
              {...(v.hash ? { hash: v.hash } : {})}
              className="flex h-full items-center gap-3 rounded-md px-2 py-1 hover:bg-gold-soft/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:justify-center"
            >
              <v.icon
                className="size-7 shrink-0 text-primary"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              <p className="min-w-0 text-[13px] leading-4 font-semibold sm:text-sm">
                {v.title}
                <span className="block text-xs font-normal text-muted-foreground">{v.note}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
