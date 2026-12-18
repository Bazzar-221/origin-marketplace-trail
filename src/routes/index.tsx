import { createFileRoute } from "@tanstack/react-router";

import { CategoryRow } from "@/components/home/CategoryRow";
import { FeaturedProducts } from "@/components/home/FeaturedProducts";
import { FeaturedMakers } from "@/components/home/OriginStory";
import { Hero } from "@/components/home/Hero";
import { HomeDiscoverySections } from "@/components/home/HomeDiscoverySections";
import { MeetArtisansSection, OurStorySection } from "@/components/home/HomeEditorialSections";
import { MakerExperienceBanners } from "@/components/home/MakerExperienceBanners";
import { Reveal } from "@/components/home/Reveal";
import { ValueProps } from "@/components/home/ValueProps";
import { parseBrowseSearch } from "@/lib/catalog-filters";

const description =
  "Discover Ethiopian handicrafts, fine art, textiles, leather and specialty coffee from independent makers, local brands and ETTE.";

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
    <div className="bg-white">
      <Reveal>
        <Hero />
      </Reveal>
      <div className="container-page flex flex-col gap-6 py-5 sm:gap-8 sm:py-7">
        <Reveal>
          <ValueProps />
        </Reveal>
        <Reveal>
          <CategoryRow />
        </Reveal>
        <Reveal>
          <MakerExperienceBanners variant="meet" />
        </Reveal>
        <Reveal>
          <FeaturedMakers />
        </Reveal>
        <Reveal>
          <FeaturedProducts
            search={search}
            onCollectionChange={(tab) =>
              void navigate({
                to: ".",
                search: (previous) => {
                  const next = { ...previous };
                  if (tab === "featured") delete next.tab;
                  else next.tab = tab;
                  return next;
                },
                replace: true,
                resetScroll: false,
              })
            }
          />
        </Reveal>
        <Reveal>
          <HomeDiscoverySections />
        </Reveal>
      </div>
      <Reveal>
        <MeetArtisansSection />
      </Reveal>
      <div className="container-page flex flex-col gap-6 py-5 sm:gap-8 sm:py-7">
        <Reveal>
          <OurStorySection />
        </Reveal>
      </div>
    </div>
  );
}
