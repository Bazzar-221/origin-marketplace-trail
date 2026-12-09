import { createFileRoute } from "@tanstack/react-router";

import { CategoryRow } from "@/components/home/CategoryRow";
import { ExportFlow } from "@/components/home/ExportFlow";
import { Hero } from "@/components/home/Hero";
import { MakerStories } from "@/components/home/MakerStories";
import { PromoCards } from "@/components/home/PromoCards";
import { ValueProps } from "@/components/home/ValueProps";
import { ProductBrowser } from "@/components/shop/ProductBrowser";
import { parseBrowseSearch } from "@/lib/catalog-filters";

const description =
  "Discover certified Ethiopian handicrafts, fine art, textiles, leather and specialty coffee from verified artisans, local brands and ETTE.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: parseBrowseSearch,
  head: () => ({
    meta: [
      { title: "ORIGIN — Authentic Ethiopia, Direct from the Source" },
      { name: "description", content: description },
      { property: "og:title", content: "ORIGIN — Authentic Ethiopia, Direct from the Source" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <div className="container-page flex flex-col gap-4 pt-4">
      <Hero />
      <CategoryRow />
      <section aria-label="Shop products" className="pt-1">
        <ProductBrowser
          search={search}
          defaultTab="featured"
          aside={<PromoCards />}
          onChange={(next) =>
            void navigate({ to: ".", search: next, replace: true, resetScroll: false })
          }
        />
      </section>
      <ValueProps />
      <div className="pt-6">
        <MakerStories />
      </div>
      <div className="pt-6">
        <ExportFlow />
      </div>
    </div>
  );
}
