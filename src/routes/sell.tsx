import { createFileRoute, Link } from "@tanstack/react-router";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/sell")({
  head: () =>
    pageMeta(
      "Sell on ORIGIN",
      "Ethiopian artisans, brands and producers can reach international and wholesale buyers through ORIGIN.",
    ),
  component: Page,
});

function Page() {
  return (
    <PageShell
      eyebrow="For makers and brands"
      title="Sell on ORIGIN"
      intro="Reach international, diaspora and wholesale buyers from one storefront."
    >
      <div className="flex max-w-3xl flex-col gap-5">
        <ul className="list-disc space-y-2 pl-5 leading-7">
          <li>Get a verified merchant badge buyers can trust.</li>
          <li>Tell your story with a maker profile.</li>
          <li>List products with export-ready details.</li>
          <li>Have orders combined with other makers' for cheaper international shipping.</li>
        </ul>
        <DemoNote>merchant applications are not open yet.</DemoNote>
        <Link
          to="/help"
          hash="contact"
          className={buttonVariants({
            variant: "outlineGold",
            className: "self-start rounded-full",
          })}
        >
          Contact the team
        </Link>
      </div>
    </PageShell>
  );
}
