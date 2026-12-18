import { createFileRoute } from "@tanstack/react-router";

import { ArtisansPage } from "@/components/discovery/ArtisansPage";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/artisans")({
  head: () =>
    pageMeta(
      "Meet the Artisans",
      "Meet the Ethiopian makers, craftspeople, and collectives represented in the ORIGIN catalog.",
    ),
  component: ArtisansPage,
});
