import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";

import {
  ShoppingActionContent,
  shoppingActionClass,
} from "@/components/shop/ShoppingActionContent";
import { buttonVariants } from "@/components/ui/button";
import { makers } from "@/data/catalog";
import { cn } from "@/lib/utils";

export function MakerStories() {
  return (
    <section id="support-local-artisans" aria-labelledby="makers-title" className="scroll-mt-32">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
            Featured artisan stories
          </p>
          <h2 id="makers-title" className="mt-1 font-display text-3xl font-semibold tracking-tight">
            Support Local Artisans
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Meet Ethiopian makers, learn about their craft and discover products connected to their
            stories.
          </p>
        </div>
        <Link
          to="/maker-stories"
          className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          All stories <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-5 grid gap-4 md:grid-cols-3">
        {makers.map((m) => (
          <li
            key={m.slug}
            className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card"
          >
            <img
              src={m.image}
              alt={`${m.name}, ${m.location}`}
              width={900}
              height={675}
              loading="lazy"
              className="aspect-16/10 w-full object-cover"
            />
            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-display text-xl font-semibold">{m.name}</h3>
              <p className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground">
                <MapPin className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
                {m.location}
              </p>
              <p className="mt-2 flex-1 text-sm leading-6">{m.summary}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                <Link
                  to="/maker-stories"
                  hash={m.slug}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  Read story <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/marketplace"
                  search={{ q: m.shopQuery }}
                  className={cn(
                    buttonVariants({ variant: "default" }),
                    shoppingActionClass,
                    "text-sm",
                  )}
                >
                  <ShoppingActionContent>Shop this maker</ShoppingActionContent>
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Maker profiles and portraits are illustrative demo content, not live merchant records.
      </p>
    </section>
  );
}
