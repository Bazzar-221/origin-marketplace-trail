import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import highlandsImg from "@/assets/highlands.jpg.asset.json";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PromoCards() {
  return (
    <section
      aria-labelledby="heritage-promo-title"
      className="group relative isolate flex min-h-52 items-end overflow-hidden rounded-xl p-5 text-primary-foreground shadow-card sm:min-h-60 sm:px-8"
    >
      <img
        src={highlandsImg.url}
        alt=""
        width={900}
        height={675}
        loading="lazy"
        className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-forest-deep/95 via-forest-deep/65 to-transparent" />
      <div className="max-w-107.5">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
          Discover Ethiopian Heritage
        </p>
        <h2
          id="heritage-promo-title"
          className="mt-2 font-display text-2xl leading-tight font-semibold sm:text-3xl"
        >
          Bring the Soul of Ethiopia to the World.
        </h2>
        <Link
          to="/marketplace"
          className={cn(buttonVariants({ variant: "gold" }), "mt-4 h-10 rounded-full px-5 text-sm")}
        >
          Explore the Collection
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
