import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, MapPin, Search, X } from "lucide-react";

import { categories, type CategoryId } from "@/data/catalog";
import { categoryName, getCatalogBrands, type CatalogBrand } from "@/lib/discovery";
import { cn } from "@/lib/utils";

const brands = getCatalogBrands();

function BrandCard({ brand }: { brand: CatalogBrand }) {
  const origins = brand.origins.join(" · ");
  const categoryLabels = brand.categoryIds.map(categoryName);

  return (
    <Link
      to="/brands"
      search={{ brand: brand.slug }}
      className="group block overflow-hidden rounded-2xl bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <img
          src={brand.coverImage}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/60 to-transparent p-4 pt-12">
          <span className="max-w-[75%] truncate rounded-full bg-white/90 px-3 py-1.5 font-display text-sm font-semibold text-[#252321] shadow-sm">
            {brand.name}
          </span>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#D4A548] text-[#171717] transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      </div>
      <div className="p-4 sm:p-5">
        <p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
          {brand.maker?.summary ??
            `Explore ${categoryLabels.join(" and ").toLowerCase()} products listed by ${brand.name}.`}
        </p>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="size-3.5 shrink-0 text-[#C99A3B]" aria-hidden="true" />
          <span>{origins || "Origin not listed"}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {categoryLabels.map((label) => (
            <span
              key={label}
              className="rounded-full bg-[#F5F1E8] px-2.5 py-1 text-[11px] text-[#55514A]"
            >
              {label}
            </span>
          ))}
        </div>
        <span className="mt-4 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary">
          Explore brand <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

function BrandProfile({ brand, onBack }: { brand: CatalogBrand; onBack: () => void }) {
  const categoriesForBrand = brand.categoryIds.map(categoryName);

  return (
    <section
      aria-labelledby="brand-profile-title"
      className="mb-10 overflow-hidden rounded-2xl bg-white shadow-card"
    >
      <div className="grid lg:grid-cols-[1fr_1fr]">
        <div className="relative min-h-64 bg-muted lg:min-h-[25rem]">
          <img src={brand.coverImage} alt="" className="absolute inset-0 size-full object-cover" />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-12">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-9 w-fit items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> All brands
          </button>
          <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
            Brand profile · illustrative catalog
          </p>
          <h1
            id="brand-profile-title"
            className="mt-2 font-display text-3xl leading-tight font-semibold sm:text-4xl"
          >
            {brand.name}
          </h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
            {brand.maker?.story ??
              `This brand profile is based on ${brand.products.length === 1 ? "a product" : `${brand.products.length} products`} listed in the ORIGIN catalog. A separate brand story is not available yet.`}
          </p>
          <dl className="mt-5 grid gap-4 border-y border-border py-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {brand.maker ? "Location" : "Catalog origin"}
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {brand.maker?.location ?? brand.origins.join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Product categories
              </dt>
              <dd className="mt-1 text-sm font-medium">{categoriesForBrand.join(", ")}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            Brand logos and contact details are not present in this demo catalog.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {brand.products.map((product) => (
              <Link
                key={product.id}
                to="/products/$productId"
                params={{ productId: product.id }}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#D4A548] px-5 text-sm font-semibold text-[#171717] transition hover:bg-[#C99A3B]"
              >
                View {product.name} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function BrandsPage({
  activeBrandSlug,
  onSelectBrand,
}: {
  activeBrandSlug?: string;
  onSelectBrand: (slug?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [origin, setOrigin] = useState<string | null>(null);
  const activeBrand = brands.find((brand) => brand.slug === activeBrandSlug);
  const categoryCards = categories
    .map((item) => ({
      ...item,
      brands: brands.filter((brand) => brand.categoryIds.includes(item.id)),
    }))
    .filter((item) => item.brands.length > 0);
  const origins = [...new Set(brands.flatMap((brand) => brand.origins))].sort();
  const matchingBrands = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return brands.filter((brand) => {
      const hasCategory = !category || brand.categoryIds.includes(category as CategoryId);
      const hasOrigin = !origin || brand.origins.includes(origin);
      const searchable = [
        brand.name,
        brand.maker?.location,
        ...brand.origins,
        ...brand.categoryIds.map(categoryName),
        ...brand.products.map((product) => product.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hasCategory && hasOrigin && (!needle || searchable.includes(needle));
    });
  }, [category, origin, query]);
  const latestBrands = [...brands].sort(
    (a, b) => b.latestProduct.addedRank - a.latestProduct.addedRank,
  );
  const popularBrands = brands.filter((brand) =>
    brand.products.some((product) => product.collections.includes("best")),
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    document.getElementById("featured-brands")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="bg-white">
      <section aria-labelledby="brands-hero-title" className="w-full bg-[#F8F5EF]">
        <div className="mx-auto grid w-full gap-8 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-12 lg:px-12 lg:py-16 2xl:px-16">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#C99A3B] uppercase">
              Discover independent brands
            </p>
            <h1
              id="brands-hero-title"
              className="mt-3 max-w-3xl font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl"
            >
              Discover Brands Worth Knowing.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Explore independent brands bringing creativity, craftsmanship, and distinctive
              products to the world.
            </p>
            <form
              onSubmit={submitSearch}
              role="search"
              className="mt-7 flex min-h-14 max-w-2xl items-center gap-3 rounded-full border border-black/10 bg-white p-1.5 pl-4 shadow-sm focus-within:ring-2 focus-within:ring-[#C99A3B]/50"
            >
              <Search className="size-5 shrink-0 text-[#827A6F]" aria-hidden="true" />
              <label className="sr-only" htmlFor="brand-search">
                Search by brand, category, or location
              </label>
              <input
                id="brand-search"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="Search brands, categories, or locations"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear brand search"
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
              href="#featured-brands"
              className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              Explore brands <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
          <div className="relative min-h-64 overflow-hidden rounded-2xl bg-muted sm:min-h-80 lg:min-h-[27rem]">
            <img
              src={brands[0]?.coverImage ?? categories[0]?.image}
              alt="Independent maker's craft featured in the ORIGIN catalog"
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent p-5 pt-16 text-white sm:p-7 sm:pt-20">
              <p className="text-xs font-medium tracking-wide text-white/80">
                Featured from the catalog
              </p>
              <p className="mt-1 font-display text-2xl font-semibold">
                {brands[0]?.name ?? "ORIGIN Makers"}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full px-5 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-16 2xl:px-16">
        {activeBrand && (
          <BrandProfile brand={activeBrand} onBack={() => onSelectBrand(undefined)} />
        )}
        {activeBrandSlug && !activeBrand && (
          <div role="alert" className="mb-8 rounded-xl bg-[#F8F5EF] p-5 text-sm">
            This brand profile is not available in the current catalog. Browse the listed brands
            below.
          </div>
        )}

        <section aria-labelledby="brand-categories-title" className="mb-14">
          <header className="mb-5">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
              Browse the catalog
            </p>
            <h2 id="brand-categories-title" className="mt-2 font-display text-3xl font-semibold">
              Brands by Category
            </h2>
          </header>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {categoryCards.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={category === item.id}
                  onClick={() => setCategory((current) => (current === item.id ? null : item.id))}
                  className={cn(
                    "group relative block aspect-[4/3] w-full overflow-hidden rounded-xl text-left focus-visible:ring-2 focus-visible:ring-[#C99A3B] focus-visible:outline-hidden",
                    category === item.id && "ring-2 ring-[#C99A3B]",
                  )}
                >
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
                  <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 text-left text-white sm:p-4">
                    <span className="font-display text-base font-semibold sm:text-lg">
                      {item.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold text-[#252321]">
                      {item.brands.length}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="featured-brands"
          aria-labelledby="featured-brands-title"
          className="scroll-mt-24"
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
                The ORIGIN edit
              </p>
              <h2 id="featured-brands-title" className="mt-2 font-display text-3xl font-semibold">
                Featured Brands
              </h2>
            </div>
            {(query || category || origin) && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory(null);
                  setOrigin(null);
                }}
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                Clear filters <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {matchingBrands.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {matchingBrands.map((brand) => (
                <li key={brand.slug}>
                  <BrandCard brand={brand} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl bg-[#F8F5EF] px-5 py-12 text-center">
              <h3 className="font-display text-xl font-semibold">No brands match those filters</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Try another brand name, category, or catalog origin.
              </p>
            </div>
          )}
        </section>

        <div className="mt-14 grid gap-10 lg:grid-cols-2">
          <section aria-labelledby="new-brands-title">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
              Fresh finds
            </p>
            <h2 id="new-brands-title" className="mt-2 font-display text-2xl font-semibold">
              New &amp; Emerging Brands
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Recently added listings from the illustrative catalog.
            </p>
            <ul className="mt-4 divide-y divide-border">
              {latestBrands.slice(0, 3).map((brand) => (
                <li key={brand.slug}>
                  <Link
                    to="/brands"
                    search={{ brand: brand.slug }}
                    className="flex min-h-16 items-center justify-between gap-3 py-3 font-medium hover:text-primary"
                  >
                    {brand.name} <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="popular-brands-title">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
              Catalog collection
            </p>
            <h2 id="popular-brands-title" className="mt-2 font-display text-2xl font-semibold">
              Popular Brands
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Brands with products in the catalog&apos;s sample best-seller collection. No sales or
              popularity metrics are available.
            </p>
            {popularBrands.length ? (
              <ul className="mt-4 divide-y divide-border">
                {popularBrands.map((brand) => (
                  <li key={brand.slug}>
                    <Link
                      to="/brands"
                      search={{ brand: brand.slug }}
                      className="flex min-h-16 items-center justify-between gap-3 py-3 font-medium hover:text-primary"
                    >
                      {brand.name} <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No brands are in that collection.
              </p>
            )}
          </section>
        </div>

        <section aria-labelledby="recent-brands-title" className="mt-14">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
            Latest catalog listings
          </p>
          <h2 id="recent-brands-title" className="mt-2 font-display text-2xl font-semibold">
            Recently Added Brands
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Based on the catalog&apos;s existing newness order; listing dates are not available.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {latestBrands.slice(0, 3).map((brand) => (
              <li key={brand.slug}>
                <Link
                  to="/brands"
                  search={{ brand: brand.slug }}
                  className="group flex h-full items-center gap-4 rounded-xl bg-[#F8F5EF] p-3 transition hover:shadow-card"
                >
                  <img
                    src={brand.latestProduct.image}
                    alt=""
                    loading="lazy"
                    className="size-20 shrink-0 rounded-lg object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-lg font-semibold">
                      {brand.name}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {brand.latestProduct.name}
                    </span>
                  </span>
                  <ArrowRight
                    className="ml-auto size-4 shrink-0 text-primary transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="brands-country-title"
          className="mt-14 rounded-2xl bg-[#F8F5EF] p-5 sm:p-8"
        >
          <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
            Explore by place
          </p>
          <h2 id="brands-country-title" className="mt-2 font-display text-2xl font-semibold">
            Brands by Country &amp; Product Origin
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Locations reflect product-origin data supplied in the catalog.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {origins.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={origin === item}
                onClick={() => setOrigin((current) => (current === item ? null : item))}
                className={cn(
                  "min-h-10 rounded-full border border-black/10 bg-white px-4 text-sm font-medium transition hover:border-[#C99A3B] hover:text-primary",
                  origin === item && "border-[#C99A3B] bg-[#D4A548]/20",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-14 flex flex-col gap-5 rounded-2xl bg-[#252321] p-6 text-[#F8F5EF] sm:flex-row sm:items-center sm:justify-between sm:p-9">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#D4A548] uppercase">
              For independent businesses
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold">
              Have a Brand Worth Sharing?
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D6D2CA]">
              Bring your products, creativity, and business to a global marketplace.
            </p>
          </div>
          <Link
            to="/sell"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D4A548] px-5 text-sm font-semibold text-[#171717] transition hover:bg-[#C99A3B]"
          >
            Join ORIGIN <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          The brand and product information shown here comes from ORIGIN&apos;s illustrative demo
          catalog. Separate brand logos, verified profiles, contact details, and company stories are
          not yet available.
        </p>
      </main>
    </div>
  );
}
