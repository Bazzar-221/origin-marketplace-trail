import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight } from "lucide-react";

import { DatabaseMarketplaceBrowser } from "@/components/shop/DatabaseMarketplaceBrowser";
import { categories, makers, products } from "@/data/catalog";
import { parseBrowseSearch } from "@/lib/catalog-filters";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/marketplace")({
  validateSearch: parseBrowseSearch,
  head: () =>
    pageMeta(
      "Discover Products",
      "Explore exceptional products from independent brands, makers and producers around the world.",
    ),
  component: Marketplace,
});

function Marketplace() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const requestedMakerSlugs = ["dorze-weavers", "yirgacheffe-growers", "sheba-leatherworks"];
  const featuredMakers = requestedMakerSlugs
    .map((slug) => makers.find((maker) => maker.slug === slug))
    .filter((maker): maker is (typeof makers)[number] => Boolean(maker));
  const extraMerchants = ["Aster Design", "Selam Crafts", "ETTE", "Rift Valley Roasters"]
    .map((name) => {
      const product = products.find((item) => item.merchant === name);
      return product ? { name, image: product.image, description: product.name } : null;
    })
    .filter((brand): brand is { name: string; image: string; description: string } => Boolean(brand));

  return (
    <div className="container-page max-w-none py-6 sm:py-8">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
          The ORIGIN edit
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Discover Products
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
          Explore exceptional products from independent brands, makers and producers around the
          world.
        </p>
      </header>
        <section aria-labelledby="marketplace-categories-title" className="mb-8">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2
              id="marketplace-categories-title"
              className="font-display text-xl font-semibold sm:text-2xl"
            >
              Featured Categories
            </h2>
            <Link
              to="/marketplace"
              className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-primary hover:underline sm:text-sm"
            >
              All products <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  to="/marketplace"
                  search={{ cat: [category.id] }}
                  className="group block overflow-hidden rounded-xl border border-border bg-card shadow-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  <div className="aspect-16/9 overflow-hidden bg-muted">
                    <img
                      src={category.image}
                      alt=""
                      width={900}
                      height={506}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <span className="flex min-h-11 items-center justify-between gap-2 px-3 text-xs font-semibold sm:text-sm">
                    {category.shortName}
                    <ArrowRight
                      className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="marketplace-brands-title" className="mb-8">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold uppercase">
                Meet the people behind the work
              </p>
              <h2
                id="marketplace-brands-title"
                className="font-display text-xl font-semibold sm:text-2xl"
              >
                Featured Brands &amp; Makers
              </h2>
            </div>
            <Link
              to="/maker-stories"
              className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-primary hover:underline sm:text-sm"
            >
              Meet the makers <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="no-scrollbar -mx-4 grid auto-cols-[minmax(7rem,1fr)] grid-flow-col gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid-flow-row lg:grid-cols-7 lg:auto-cols-auto lg:overflow-visible lg:px-0">
            {featuredMakers.map((maker) => (
              <li key={maker.slug} className="min-w-0 snap-start">
                <Link to="/maker-stories" hash={maker.slug} className="group flex h-full min-w-0 flex-col items-center rounded-xl px-2 py-2 text-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                  <span className="size-24 shrink-0 overflow-hidden rounded-full border border-[#E8E2D9] bg-white shadow-sm transition duration-300 group-hover:scale-[1.04] group-hover:shadow-md motion-reduce:transition-none sm:size-[104px]">
                    <img src={maker.image} alt={maker.name} width={120} height={120} loading="lazy" className="size-full aspect-square object-cover" />
                  </span>
                  <span className="mt-3 line-clamp-2 min-h-9 w-full text-xs leading-4 font-semibold text-[#292929] transition-colors group-hover:text-[#8D6B2E] sm:text-sm">{maker.name}</span>
                  <span className="mt-1 line-clamp-2 min-h-8 w-full text-[11px] leading-4 text-[#77736C] sm:text-xs">{maker.craft}</span>
                </Link>
              </li>
            ))}
            {extraMerchants.map((brand) => (
              <li key={brand.name} className="min-w-0 snap-start">
                <Link to="/marketplace" search={brand.name === "ETTE" ? { tab: "ette" } : { q: brand.name }} className="group flex h-full min-w-0 flex-col items-center rounded-xl px-2 py-2 text-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
                  <span className="size-24 shrink-0 overflow-hidden rounded-full border border-[#E8E2D9] bg-white shadow-sm transition duration-300 group-hover:scale-[1.04] group-hover:shadow-md motion-reduce:transition-none sm:size-[104px]">
                    <img src={brand.image} alt={brand.name} width={120} height={120} loading="lazy" className="size-full aspect-square object-cover" />
                  </span>
                  <span className="mt-3 line-clamp-2 min-h-9 w-full text-xs leading-4 font-semibold text-[#292929] transition-colors group-hover:text-[#8D6B2E] sm:text-sm">{brand.name === "ETTE" ? "ETTE Collection" : brand.name}</span>
                  <span className="mt-1 line-clamp-2 min-h-8 w-full text-[11px] leading-4 text-[#77736C] sm:text-xs">{brand.name === "ETTE" ? "Ethiopian Tourist Trading Enterprise" : brand.description}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Maker profiles are illustrative demo content, not live merchant records.
          </p>
        </section>

        <div>
          <DatabaseMarketplaceBrowser
            search={search}
            onChange={(next) =>
              void navigate({ to: ".", search: next, replace: true, resetScroll: false })
            }
          />
        </div>
    </div>
  );
}
