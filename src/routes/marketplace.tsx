import { createFileRoute } from "@tanstack/react-router";

import { CategoryRow } from "@/components/home/CategoryRow";
import { ProductBrowser } from "@/components/shop/ProductBrowser";
import { parseBrowseSearch } from "@/lib/catalog-filters";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/marketplace")({
  validateSearch: parseBrowseSearch,
  head: () =>
    pageMeta(
      "Global Marketplace",
      "Shop Ethiopian handicrafts, art, textiles, leather and coffee from verified merchants. Search, filter and compare.",
    ),
  component: Marketplace,
});

function Marketplace() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <div className="container-page py-6 lg:py-8">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">Explore</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Global Marketplace
        </h1>
        <p className="mt-2 text-muted-foreground">
          Every product is listed by a verified Ethiopian maker, brand or ETTE. Filter by category,
          merchant type and price.
        </p>
      </header>
      <div className="mt-6">
        <CategoryRow />
      </div>
      <div className="mt-5">
        <ProductBrowser
          search={search}
          defaultTab="all"
          onChange={(next) =>
            void navigate({ to: ".", search: next, replace: true, resetScroll: false })
          }
        />
      </div>
    </div>
  );
}
