import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";

import wholesaleImg from "@/assets/wholesale.jpg.asset.json";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ExportFlow() {
  return (
    <section
      aria-labelledby="export-title"
      className="relative isolate grid overflow-hidden rounded-lg bg-forest-deep text-primary-foreground shadow-card md:grid-cols-[1fr_1.2fr]"
    >
      <img
        src={wholesaleImg.url}
        alt=""
        width={900}
        height={675}
        loading="lazy"
        className="absolute inset-0 -z-20 size-full object-cover md:static md:col-start-1 md:row-span-2 md:h-full md:min-h-[185px]"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-forest-deep/95 via-forest-deep/85 to-forest-deep/60 md:hidden" />
      <div className="px-5 py-6 sm:px-7 md:col-start-2 md:row-start-1 md:self-end">
        <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
          Wholesale sourcing
        </p>
        <h2 id="export-title" className="mt-1 font-display text-2xl leading-tight font-semibold">
          Bring Ethiopian products to your market.
        </h2>
        <p className="mt-2 max-w-xl text-sm text-primary-foreground/85">
          Explore the wholesale marketplace ORIGIN is building for retailers, cafés, importers and
          independent makers.
        </p>
      </div>
      <div className="flex flex-col gap-4 px-5 pb-6 sm:px-7 md:col-start-2 md:row-start-2 md:flex-row md:items-center md:justify-between">
        <ul className="grid gap-1.5 text-xs sm:grid-cols-2">
          {["Product discovery", "Supplier profiles", "Export model roadmap"].map((benefit) => (
            <li key={benefit} className="flex items-center gap-1.5">
              <Check className="size-3.5 text-gold" aria-hidden="true" />
              {benefit}
            </li>
          ))}
        </ul>
        <Link
          to="/wholesale"
          className={cn(
            buttonVariants({ variant: "gold" }),
            "h-10 shrink-0 self-start rounded-full px-5 md:self-auto",
          )}
        >
          Explore wholesale <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      <p className="px-5 pb-5 text-xs text-primary-foreground/70 sm:px-7 md:col-start-2 md:row-start-3 md:pb-6">
        Wholesale pricing, RFQs, supplier verification and export services are not live yet.
      </p>
    </section>
  );
}
