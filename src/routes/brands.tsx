import { createFileRoute } from "@tanstack/react-router";

import { BrandsPage } from "@/components/discovery/BrandsPage";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/brands")({
  validateSearch: (search: Record<string, unknown>) => ({
    brand: typeof search["brand"] === "string" ? search["brand"] : undefined,
  }),
  head: () =>
    pageMeta(
      "Discover Brands",
      "Discover independent brands, creative businesses, and makers listed in the ORIGIN catalog.",
    ),
  component: BrandsRoute,
});

function BrandsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <BrandsPage
      {...(search.brand ? { activeBrandSlug: search.brand } : {})}
      onSelectBrand={(brand) =>
        void navigate({ search: { brand }, replace: true, resetScroll: false })
      }
    />
  );
}
