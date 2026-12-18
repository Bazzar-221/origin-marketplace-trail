import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";

import highlandsImg from "@/assets/highlands.jpg.asset.json";
import { buttonVariants } from "@/components/ui/button";
import { makers } from "@/data/catalog";
import { cn } from "@/lib/utils";

export function MeetArtisansSection() {
  return (
    <section
      aria-labelledby="meet-artisans-title"
      className="w-full bg-[#F5F4EF] py-12 text-[#151515] sm:py-16 lg:py-24"
    >
      <div className="mx-auto w-full px-5 sm:px-8 lg:px-12 2xl:px-16">
        <header className="mb-9 grid gap-6 sm:mb-12 lg:grid-cols-12 lg:items-end lg:gap-8">
          <div className="lg:col-span-8">
            <p className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.2em] text-[#77736C] uppercase sm:text-xs">
              <span className="h-px w-9 bg-[#D4A548]" aria-hidden="true" />
              Crafted by hand, carried forward
            </p>
            <h2
              id="meet-artisans-title"
              className="mt-5 max-w-6xl font-sans text-5xl leading-[0.9] font-bold tracking-[-0.055em] sm:text-7xl lg:text-[clamp(5rem,9vw,9rem)]"
            >
              Meet the Makers
            </h2>
          </div>
          <div className="flex flex-col items-start gap-4 border-l border-[#D4A548]/60 pl-4 sm:max-w-xl sm:pl-5 lg:col-span-4 lg:ml-auto lg:pb-2">
            <p className="text-sm leading-6 text-[#77736C] sm:text-base sm:leading-7">
              Discover the people, places and traditions behind independent Ethiopian crafts.
            </p>
            <Link
              to="/maker-stories"
              className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#151515] transition-colors hover:text-[#8E681F] focus-visible:ring-2 focus-visible:ring-[#D4A548] focus-visible:outline-hidden"
            >
              All maker stories <ArrowRight className="size-4 text-[#D4A548]" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 lg:gap-5">
          {makers.map((maker, index) => {
            const featured = index === 0;
            const supportingLayout = index === 1;

            return (
              <li
                key={maker.slug}
                className={cn(
                  featured
                    ? "md:col-span-2 lg:col-span-7 lg:row-span-2"
                    : "md:col-span-1 lg:col-span-5",
                  featured
                    ? "min-h-[30rem] sm:min-h-[38rem] lg:min-h-[43rem]"
                    : "min-h-[26rem] lg:min-h-0",
                )}
              >
                <Link
                  to="/maker-stories"
                  hash={maker.slug}
                  aria-label={`Discover ${maker.name}: ${maker.craft}`}
                  className={cn(
                    "group relative flex h-full overflow-hidden rounded-lg bg-white shadow-[0_10px_36px_-28px_rgba(21,21,21,0.38)] focus-visible:ring-2 focus-visible:ring-[#D4A548] focus-visible:outline-hidden",
                    featured ? "min-h-[30rem] sm:min-h-[38rem] lg:min-h-[43rem]" : "flex-col",
                    !featured && supportingLayout && "lg:grid lg:grid-cols-[0.92fr_1.08fr]",
                    !featured && !supportingLayout && "lg:grid lg:grid-cols-[1.08fr_0.92fr]",
                  )}
                >
                  {featured ? (
                    <>
                      <img
                        src={maker.image}
                        alt=""
                        width={1200}
                        height={900}
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.025] motion-reduce:transition-none"
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/10 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8 lg:p-10">
                        <p className="mb-3 inline-flex border-b border-[#D4A548] pb-1 text-[10px] font-semibold tracking-[0.16em] text-white/85 uppercase">
                          Illustrative maker profile
                        </p>
                        <h3 className="max-w-2xl font-display text-3xl leading-[1.02] font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                          {maker.name}
                        </h3>
                        <p className="mt-2 flex items-center gap-1.5 text-sm text-white/85">
                          <MapPin className="size-4 text-[#D4A548]" aria-hidden="true" />
                          {maker.location}
                        </p>
                        <p className="mt-3 text-sm font-semibold text-white/95 sm:text-base">
                          {maker.craft}
                        </p>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/80 sm:text-base sm:leading-7">
                          {maker.summary}
                        </p>
                        <span className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-white">
                          Discover their story
                          <ArrowRight
                            className="size-4 text-[#D4A548] motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className={cn(
                          "relative shrink-0 overflow-hidden bg-[#EAE8E1]",
                          supportingLayout
                            ? "aspect-[16/10] lg:aspect-auto"
                            : "aspect-[4/3] lg:order-2 lg:aspect-auto",
                        )}
                      >
                        <img
                          src={maker.image}
                          alt=""
                          width={1200}
                          height={900}
                          loading="lazy"
                          className="size-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.035] motion-reduce:transition-none"
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-center p-5 sm:p-6 lg:p-5">
                        <p className="text-[10px] font-semibold tracking-[0.16em] text-[#9A742E] uppercase">
                          Maker profile · 0{index + 1}
                        </p>
                        <h3 className="mt-3 font-display text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
                          {maker.name}
                        </h3>
                        <p className="mt-3 flex items-center gap-1.5 text-xs text-[#77736C] sm:text-sm">
                          <MapPin className="size-3.5 shrink-0 text-[#D4A548]" aria-hidden="true" />
                          <span>{maker.location}</span>
                        </p>
                        <p className="mt-3 text-sm font-semibold text-[#151515]">{maker.craft}</p>
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#77736C]">
                          {maker.summary}
                        </p>
                        <span className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#151515]">
                          Meet the maker
                          <ArrowRight
                            className="size-4 text-[#D4A548] motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Maker names, stories, locations and portraits in this demo are illustrative, not verified
          merchant records.
        </p>
      </div>
    </section>
  );
}

export function OurStorySection() {
  return (
    <section
      aria-labelledby="our-story-title"
      className="grid overflow-hidden rounded-2xl border border-border bg-cream shadow-card lg:grid-cols-2"
    >
      <div className="flex flex-col items-start justify-center p-5 sm:p-8 lg:p-10">
        <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">Who we are</p>
        <h2
          id="our-story-title"
          className="mt-2 font-display text-3xl leading-tight font-semibold sm:text-4xl"
        >
          Every Creation Has a Story
        </h2>
        <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
          ORIGIN is an independent Ethiopian marketplace shaped around the people and traditions
          behind each product. We want customers around the world to discover Ethiopian makers,
          understand where a creation comes from, and find a clearer path to the hands that made it.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="border-t border-border pt-3">
            <h3 className="font-display text-lg font-semibold">Our mission</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Make Ethiopian craft, origin and maker stories easier to discover while building
              pathways for independent producers to reach more customers.
            </p>
          </div>
          <div className="border-t border-border pt-3">
            <h3 className="font-display text-lg font-semibold">Our vision</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              A future where buyers can order authentic Ethiopian work across borders and receive it
              with its story, while traditional craftsmanship continues to thrive.
            </p>
          </div>
        </div>
        <Link
          to="/about"
          className={cn(buttonVariants({ variant: "default" }), "mt-6 h-11 rounded-full px-5")}
        >
          Discover Our Story <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      <div className="relative min-h-64 bg-muted lg:min-h-full">
        <img
          src={highlandsImg.url}
          alt="Ethiopian highland landscape"
          width={1200}
          height={1000}
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
      </div>
    </section>
  );
}
