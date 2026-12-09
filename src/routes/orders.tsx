import { createFileRoute, Link } from "@tanstack/react-router";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/orders")({
  head: () => pageMeta("Orders", "Track and review your ORIGIN orders."),
  component: Page,
});

function Page() {
  return (
    <PageShell
      eyebrow="Your account"
      title="Orders"
      intro="Your orders will appear here once you have bought something."
    >
      <div className="flex max-w-3xl flex-col gap-5">
        <DemoNote>ordering and order tracking are not switched on yet.</DemoNote>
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
