import { Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, Users } from "lucide-react";

import highlandsImg from "@/assets/highlands.jpg.asset.json";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PromoCards() {
  return (
    <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-1">
      <section className="relative isolate flex min-h-[250px] flex-col justify-end overflow-hidden rounded-xl p-5 text-primary-foreground shadow-card xl:min-h-[330px]">
        <img
          src={highlandsImg.url}
          alt=""
          width={900}
          height={1200}
          loading="lazy"
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-forest-deep via-forest-deep/60 to-forest-deep/10" />
        <h2 className="text-[26px] leading-[1.15] font-semibold italic">
          Bring the Soul of Ethiopia to the World
        </h2>
        <p className="mt-2 text-sm text-primary-foreground/90">Shop. Support. Share.</p>
        <Link
          to="/marketplace"
          className={cn(
            buttonVariants({ variant: "gold" }),
            "mt-4 h-10 self-start rounded-full px-5",
          )}
        >
          Discover More
          <ArrowRight aria-hidden="true" />
        </Link>
      </section>

      <section className="flex flex-col rounded-xl border border-border bg-card p-4 shadow-card">
        <Users className="size-6 text-gold" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-semibold">Maker Stories</h2>
        <p className="mt-1 flex-1 text-sm text-muted-foreground">
          Meet the weavers, growers and craftspeople behind every product.
        </p>
        <Link
          to="/maker-stories"
          className="mt-3 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          Read the stories <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>

      <section className="flex flex-col rounded-xl bg-espresso p-4 text-primary-foreground shadow-card">
        <Boxes className="size-6 text-gold" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-semibold">B2B Wholesale</h2>
        <p className="mt-1 flex-1 text-sm text-primary-foreground/80">
          Source from multiple verified Ethiopian makers in one consolidated export order.
        </p>
        <Link
          to="/wholesale"
          className={cn(
            buttonVariants({ variant: "outlineGold", size: "sm" }),
            "mt-3 self-start rounded-full",
          )}
        >
          Explore Wholesale
          <ArrowRight aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
