import { createFileRoute, Link } from "@tanstack/react-router";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () =>
    pageMeta(
      "About ORIGIN",
      "ORIGIN is an independent Ethiopian global commerce and export marketplace connecting buyers with verified makers.",
    ),
  component: Page,
});

function Page() {
  return (
    <PageShell
      eyebrow="Our story"
      title="About ORIGIN"
      intro="An independent Ethiopian global commerce and export marketplace — direct from source."
    >
      <div className="flex max-w-3xl flex-col gap-5">
        <p className="leading-7">
          ORIGIN connects international buyers, the Ethiopian diaspora, wholesale buyers and local
          customers with the people who make Ethiopia's best products: independent artisans, local
          manufacturers and brands, specialty coffee producers, food and agro-processors, fashion
          and textile businesses, and fine art and handicraft producers.
        </p>
        <p className="leading-7">
          The Ethiopian Tourist Trading Enterprise (ETTE) is an institutional partner and sells on
          the platform alongside independent merchants. ORIGIN itself is independent.
        </p>
        <p className="leading-7">
          What sets ORIGIN apart: authentic source discovery, verified merchants and product origin,
          maker storytelling, export-ready product information, and consolidation of orders from
          many merchants into one export shipment.
        </p>
        <Link
          to="/marketplace"
          className={buttonVariants({ variant: "default", className: "self-start rounded-full" })}
        >
          Explore the marketplace
        </Link>
      </div>
    </PageShell>
  );
}
