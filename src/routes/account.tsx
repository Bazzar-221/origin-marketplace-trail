import { createFileRoute, Link } from "@tanstack/react-router";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/account")({
  head: () => pageMeta("Account", "Sign in to manage your ORIGIN account, addresses and wishlist."),
  component: Page,
});

function Page() {
  return (
    <PageShell
      eyebrow="Your account"
      title="Account"
      intro="Manage your details, addresses and saved items in one place."
    >
      <div className="flex max-w-3xl flex-col gap-5">
        <DemoNote>
          sign-in is not available yet. Your cart and wishlist are kept only until you reload the
          page.
        </DemoNote>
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
