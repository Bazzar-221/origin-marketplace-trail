import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { makers } from "@/data/catalog";

export function MakerStories() {
  return (
    <section aria-labelledby="makers-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
            Meet the makers
          </p>
          <h2 id="makers-title" className="mt-1 text-3xl font-semibold tracking-tight">
            Maker Stories
          </h2>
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
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-display text-xl font-semibold">{m.name}</h3>
              <p className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground">
                <MapPin className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
                {m.location}
              </p>
              <p className="mt-2 flex-1 text-sm leading-6">{m.summary}</p>
              <Link
                to="/maker-stories"
                hash={m.slug}
                className="mt-3 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                Explore Story <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
