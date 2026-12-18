import { createFileRoute } from "@tanstack/react-router";
import { BuyerAccountPage } from "@/components/account/BuyerAccount";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/dashboard/buyer")({
  head: () =>
    pageMeta("Buyer Dashboard", "Manage your ORIGIN orders, wishlist, and followed brands."),
  component: BuyerAccountPage,
});
