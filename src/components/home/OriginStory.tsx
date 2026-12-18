import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { makers, products } from "@/data/catalog";

export function MarketplacePurpose() {
  return (
    <section
      aria-labelledby="marketplace-purpose-title"
      className="relative isolate overflow-hidden rounded-2xl border border-border bg-cream px-5 py-7 shadow-card sm:px-8 sm:py-9 lg:px-10"
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 -z-10 w-1/3 bg-linear-to-l from-gold-soft/70 to-transparent"
      />
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-10">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            The ORIGIN challenge
          </p>
          <h2
            id="marketplace-purpose-title"
            className="mt-2 max-w-md font-display text-3xl leading-tight font-semibold sm:text-4xl"
          >
            A marketplace to the world’s doors
          </h2>
        </div>
        <div className="border-t border-border pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <p className="font-display text-xl leading-snug font-semibold sm:text-2xl">
            How can a buyer anywhere order from Ethiopia’s artisans and receive it at the door, with
            its story, while the artisan is paid?
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            ORIGIN’s purpose is to open Ethiopia’s artisans to buyers anywhere. The complete
            payment, export, shipping and customer-service journey is not yet available through
            ORIGIN; building that chain from Ethiopia is the challenge.
          </p>
          <Link
            to="/marketplace"
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            Explore the marketplace <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FeaturedMakers() {
  const etteImage = products.find((product) => product.merchant === "ETTE")?.image;

  return (
    <section aria-labelledby="brands-title" className="h-full">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            Independent makers &amp; partners
          </p>
          <h2 id="brands-title" className="font-display text-2xl font-semibold sm:text-[28px]">
            Featured Brands &amp; Makers
          </h2>
        </div>
        <Link
          to="/maker-stories"
          className="inline-flex min-h-10 items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary hover:underline sm:text-sm"
        >
          View all <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 lg:grid-cols-4 lg:gap-x-8 xl:gap-x-10">
        {makers.map((maker) => (
          <li key={maker.slug}>
            <Link
              to="/maker-stories"
              hash={maker.slug}
              aria-label={`${maker.name}: ${maker.craft}`}
              className="group flex h-full flex-col items-center text-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <span className="relative block aspect-square w-full max-w-44 overflow-hidden rounded-full border border-[#E8E2D9] bg-white shadow-sm transition duration-300 group-hover:shadow-md xl:max-w-48">
                <img
                  src={maker.image}
                  alt={`${maker.name} craft profile`}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                />
              </span>
              <span className="mt-3 line-clamp-2 font-display text-sm leading-5 font-semibold text-[#292929] transition-colors group-hover:text-[#B89552] sm:text-base">
                {maker.name}
              </span>
              <span className="mt-1 line-clamp-2 text-xs leading-5 text-[#77736C] sm:text-sm">
                {maker.craft}
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            to="/marketplace"
            search={{ tab: "ette" }}
            aria-label="ETTE Collection: Ethiopian Tourist Trading Enterprise"
            className="group flex h-full flex-col items-center text-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            <span className="relative block aspect-square w-full max-w-44 overflow-hidden rounded-full border border-[#E8E2D9] bg-white shadow-sm transition duration-300 group-hover:shadow-md xl:max-w-48">
              {etteImage ? (
                <img
                  src={etteImage}
                  alt="ETTE Ethiopian product collection"
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                />
              ) : (
                <span className="flex size-full items-center justify-center font-display text-2xl font-semibold text-[#B89552]">
                  ETTE
                </span>
              )}
            </span>
            <span className="mt-3 line-clamp-2 font-display text-sm leading-5 font-semibold text-[#292929] transition-colors group-hover:text-[#B89552] sm:text-base">
              ETTE Collection
            </span>
            <span className="mt-1 line-clamp-2 text-xs leading-5 text-[#77736C] sm:text-sm">
              Ethiopian Tourist Trading Enterprise
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
