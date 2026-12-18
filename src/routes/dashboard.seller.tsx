import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/components/account/DashboardPages";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/dashboard/seller")({
  head: () =>
    pageMeta(
      "Seller Dashboard",
      "Manage your ORIGIN store, products, orders, and wholesale requests.",
    ),
  component: () => <DashboardPage role="seller" />,
});
