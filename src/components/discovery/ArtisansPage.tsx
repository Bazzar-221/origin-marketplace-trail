import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, Search, X } from "lucide-react";

import { makers } from "@/data/catalog";
import { getMakerProducts } from "@/lib/discovery";
import { cn } from "@/lib/utils";

export function ArtisansPage() {
  const [query, setQuery] = useState("");
  const [craft, setCraft] = useState<string | null>(null);
  const [location, setLocation] = useState<string | null>(null);
  const crafts = [...new Set(makers.map((maker) => maker.craft))];
  const locations = [...new Set(makers.map((maker) => maker.location))];
  const filteredMakers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return makers.filter((maker) => {
      const matchesCraft = !craft || maker.craft === craft;
      const matchesLocation = !location || maker.location === location;
      const searchable =
        `${maker.name} ${maker.craft} ${maker.location} ${maker.summary}`.toLowerCase();
      return matchesCraft && matchesLocation && (!needle || searchable.includes(needle));
    });
  }, [craft, location, query]);
  const communities = makers.filter((maker) =>
    /collective|cooperative|community/i.test(maker.name),
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    document.getElementById("featured-artisans")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="bg-white">
      <section aria-labelledby="artisans-hero-title" className="w-full bg-[#F8F5EF]">
        <div className="mx-auto grid w-full gap-8 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12 lg:px-12 lg:py-16 2xl:px-16">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#C99A3B] uppercase">
              Every creation has a story
            </p>
            <h1
              id="artisans-hero-title"
              className="mt-3 max-w-3xl font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl"
            >
              Meet the Hands Behind the Craft.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Discover the talented makers preserving traditions and creating beautiful handmade
              products.
            </p>
            <form
              onSubmit={submitSearch}
              role="search"
              className="mt-7 flex min-h-14 max-w-2xl items-center gap-3 rounded-full border border-black/10 bg-white p-1.5 pl-4 shadow-sm focus-within:ring-2 focus-within:ring-[#C99A3B]/50"
            >
              <Search className="size-5 shrink-0 text-[#827A6F]" aria-hidden="true" />
              <label className="sr-only" htmlFor="artisan-search">
                Search by artisan name, craft, or location
              </label>
              <input
                id="artisan-search"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="Search artisans, crafts, or locations"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear artisan search"
                  onClick={() => setQuery("")}
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-muted"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                className="min-h-11 shrink-0 rounded-full bg-[#D4A548] px-5 text-sm font-semibold text-[#171717] transition hover:bg-[#C99A3B]"
              >
                Search
              </button>
            </form>
            <a
              href="#featured-artisans"
              className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              Explore artisans <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
          <div className="relative min-h-72 overflow-hidden rounded-2xl bg-muted sm:min-h-96 lg:min-h-[31rem]">
            <img
              src={makers[0]?.image}
              alt="Maker working at a traditional loom"
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent p-5 pt-20 text-white sm:p-7 sm:pt-24">
              <p className="text-xs font-medium tracking-wide text-white/80">A maker story</p>
              <p className="mt-1 font-display text-2xl font-semibold">
                {makers[0]?.name ?? "Artisan stories"}
              </p>
              {makers[0] && <p className="mt-1 text-sm text-white/85">{makers[0].craft}</p>}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full px-5 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-16 2xl:px-16">
        <section aria-labelledby="artisan-crafts-title" className="mb-14">
          <header className="mb-5">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
              Discover by craft
            </p>
            <h2 id="artisan-crafts-title" className="mt-2 font-display text-3xl font-semibold">
              Artisans by Craft
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Browse the craft specialties currently represented in the maker catalog.
            </p>
          </header>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {crafts.map((item) => {
              const maker = makers.find((profile) => profile.craft === item);
              if (!maker) return null;

              return (
                <li key={item}>
                  <button
                    type="button"
                    aria-pressed={craft === item}
                    onClick={() => setCraft((current) => (current === item ? null : item))}
                    className={cn(
                      "group flex min-h-32 w-full items-center gap-4 overflow-hidden rounded-xl bg-[#F8F5EF] text-left transition hover:-translate-y-0.5 hover:shadow-card focus-visible:ring-2 focus-visible:ring-[#C99A3B] focus-visible:outline-hidden",
                      craft === item && "ring-2 ring-[#C99A3B]",
                    )}
                  >
                    <img
                      src={maker.image}
                      alt=""
                      loading="lazy"
                      className="h-32 w-36 shrink-0 object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="min-w-0 py-4 pr-4">
                      <span className="block font-display text-lg leading-snug font-semibold">
                        {item}
                      </span>
                      <span className="mt-2 block line-clamp-2 text-xs leading-5 text-muted-foreground">
                        {maker.summary}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          id="featured-artisans"
          aria-labelledby="featured-artisans-title"
          className="scroll-mt-24"
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
                People behind the work
              </p>
              <h2 id="featured-artisans-title" className="mt-2 font-display text-3xl font-semibold">
                Featured Artisans
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="artisan-craft-filter">
                Filter artisans by craft
              </label>
              <select
                id="artisan-craft-filter"
                value={craft ?? ""}
                onChange={(event) => setCraft(event.currentTarget.value || null)}
                className="min-h-10 rounded-full border border-black/10 bg-white px-4 text-sm"
              >
                <option value="">All crafts</option>
                {crafts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="artisan-location-filter">
                Filter artisans by location
              </label>
              <select
                id="artisan-location-filter"
                value={location ?? ""}
                onChange={(event) => setLocation(event.currentTarget.value || null)}
                className="min-h-10 max-w-56 rounded-full border border-black/10 bg-white px-4 text-sm"
              >
                <option value="">All locations</option>
                {locations.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(query || craft || location) && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-[#F8F5EF] px-4 py-2.5 text-sm">
              <span>{filteredMakers.length} matching artisan profiles</span>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCraft(null);
                  setLocation(null);
                }}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Reset <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
          {filteredMakers.length ? (
            <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredMakers.map((maker, index) => {
                const associatedProducts = getMakerProducts(maker);

                return (
                  <li key={maker.slug}>
                    <Link
                      to="/maker-stories"
                      hash={maker.slug}
                      className="group block h-full overflow-hidden rounded-2xl bg-[#F8F5EF] transition duration-300 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-[#C99A3B] focus-visible:outline-hidden"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                        <img
                          src={maker.image}
                          alt=""
                          loading={index === 0 ? "eager" : "lazy"}
                          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                        <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[#252321]">
                          {maker.craft}
                        </span>
                      </div>
                      <div className="p-5 sm:p-6">
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="size-3.5 text-[#C99A3B]" aria-hidden="true" />
                          {maker.location}
                        </p>
                        <h3 className="mt-2 font-display text-2xl font-semibold">{maker.name}</h3>
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                          {maker.summary}
                        </p>
                        {associatedProducts.length > 0 && (
                          <p className="mt-3 text-xs text-muted-foreground">
                            {associatedProducts.length} associated catalog product
                            {associatedProducts.length === 1 ? "" : "s"}
                          </p>
                        )}
                        <span className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary">
                          Discover their story
                          <ArrowRight
                            className="size-4 transition-transform group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-2xl bg-[#F8F5EF] px-5 py-12 text-center">
              <h3 className="font-display text-xl font-semibold">No artisans match your search</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Try another name, craft, or location.
              </p>
            </div>
          )}
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            Maker profiles and portraits in this demo are illustrative, not verified merchant
            records.
          </p>
        </section>

        <section aria-labelledby="craft-stories-title" className="mt-16">
          <header className="mb-5 max-w-3xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
              Materials, memory, and making
            </p>
            <h2 id="craft-stories-title" className="mt-2 font-display text-3xl font-semibold">
              Stories Behind the Craft
            </h2>
          </header>
          <ul className="grid gap-5 lg:grid-cols-2">
            {makers.slice(0, 2).map((maker) => (
              <li key={maker.slug}>
                <Link
                  to="/maker-stories"
                  hash={maker.slug}
                  className="group grid h-full overflow-hidden rounded-2xl bg-[#F8F5EF] sm:grid-cols-[0.85fr_1.15fr]"
                >
                  <div className="min-h-52 overflow-hidden bg-muted sm:min-h-64">
                    <img
                      src={maker.image}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-col justify-center p-5 sm:p-6">
                    <p className="text-xs font-semibold tracking-wide text-[#C99A3B] uppercase">
                      {maker.craft}
                    </p>
                    <h3 className="mt-2 font-display text-xl font-semibold">{maker.name}</h3>
                    <p className="mt-3 line-clamp-5 text-sm leading-6 text-muted-foreground">
                      {maker.story}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      Read the story <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="artisan-communities-title" className="mt-16">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
            Working together
          </p>
          <h2 id="artisan-communities-title" className="mt-2 font-display text-3xl font-semibold">
            Artisan Communities
          </h2>
          {communities.length ? (
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {communities.map((maker) => (
                <li key={maker.slug}>
                  <Link
                    to="/maker-stories"
                    hash={maker.slug}
                    className="group flex h-full flex-col rounded-2xl border border-border/70 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-md sm:p-7"
                  >
                    <p className="text-xs font-semibold tracking-wide text-[#C99A3B] uppercase">
                      Collective profile · illustrative
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-semibold">{maker.name}</h3>
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="size-4 text-[#C99A3B]" aria-hidden="true" />
                      {maker.location}
                    </p>
                    <p className="mt-3 text-sm font-medium">{maker.craft}</p>
                    <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                      {maker.summary}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      Explore community <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-xl bg-[#F8F5EF] p-5 text-sm text-muted-foreground">
              No community profiles are listed in the current maker catalog.
            </p>
          )}
        </section>

        <section className="mt-16 flex flex-col gap-5 rounded-2xl bg-[#252321] p-6 text-[#F8F5EF] sm:flex-row sm:items-center sm:justify-between sm:p-9">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#D4A548] uppercase">
              For makers and craft communities
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold">
              Your Craftsmanship Deserves to Be Discovered.
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D6D2CA]">
              Share your skills, tell your story, and introduce your creations to customers around
              the world.
            </p>
          </div>
          <Link
            to="/register/seller"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D4A548] px-5 text-sm font-semibold text-[#171717] transition hover:bg-[#C99A3B]"
          >
            Join as an Artisan <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
      </main>
    </div>
  );
}
