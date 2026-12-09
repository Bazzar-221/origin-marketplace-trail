import { Link } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, Headphones, Plane, QrCode, ShieldCheck } from "lucide-react";

import heroImg from "@/assets/hero.jpg.asset.json";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const trustItems = [
  { icon: ShieldCheck, title: "Verified Merchants", note: "(ETTE & Partners)" },
  { icon: BadgeCheck, title: "Authentic Ethiopian Origin", note: "Traceable to the maker" },
  { icon: Plane, title: "Worldwide Shipping", note: "Export-ready dispatch" },
  { icon: Headphones, title: "Dedicated Customer Support", note: "Here to help" },
];

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="grid overflow-hidden rounded-xl border border-border bg-card shadow-card lg:grid-cols-[minmax(0,1fr)_215px]"
    >
      <div className="relative isolate flex min-h-[300px] items-center lg:min-h-[310px]">
        <img
          src={heroImg.url}
          alt=""
          width={1904}
          height={816}
          fetchPriority="high"
          className="absolute inset-0 -z-20 size-full object-cover object-[78%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-background/80 md:hidden" />
        <div className="absolute inset-y-0 left-0 -z-10 hidden w-[72%] bg-linear-to-r from-background from-35% via-background/75 to-transparent md:block" />

        <div className="max-w-[620px] px-5 py-8 sm:px-8 lg:px-10">
          <h1
            id="hero-title"
            className="text-[34px] leading-[1.05] font-semibold tracking-tight text-foreground sm:text-[44px] xl:text-[52px]"
          >
            Authentic Ethiopia, Direct from the Source
          </h1>
          <p className="mt-4 max-w-[520px] text-[15px] leading-6 text-foreground/90 sm:text-base">
            Discover certified Ethiopian handicrafts, fine art, textiles, leather, and specialty
            coffee from independent artisans, local brands, and ETTE—delivered straight to your
            doorstep.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/marketplace"
              className={cn(
                buttonVariants({ variant: "default" }),
                "h-11 rounded-full px-6 text-[15px] active:bg-forest-deep",
              )}
            >
              Shop Global Marketplace
              <ArrowRight aria-hidden="true" />
            </Link>
            <Link
              to="/qr-scan"
              className={cn(
                buttonVariants({ variant: "outlineGold" }),
                "h-11 rounded-full px-6 text-[15px]",
              )}
            >
              <QrCode aria-hidden="true" />
              Scan In-Store QR
            </Link>
          </div>
        </div>
      </div>

      <aside
        aria-label="Verification and trust"
        className="border-t border-border bg-background lg:border-t-0 lg:border-l"
      >
        <ul className="grid h-full grid-cols-2 gap-x-4 gap-y-4 p-4 sm:grid-cols-4 lg:grid-cols-1 lg:content-around lg:gap-y-3 lg:py-5">
          {trustItems.map((item) => (
            <li key={item.title} className="flex items-center gap-3">
              <item.icon className="size-7 shrink-0 text-primary" aria-hidden="true" />
              <p className="min-w-0 text-[13px] leading-[1.25] font-semibold">
                {item.title}
                <span className="block text-xs font-normal text-muted-foreground">{item.note}</span>
              </p>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  );
}
