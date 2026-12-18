import { createFileRoute } from "@tanstack/react-router";

import { WholesaleBuyerDashboard } from "@/components/account/WholesaleBuyerDashboard";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/dashboard/wholesale")({
  head: () =>
    pageMeta("Wholesale Buyer Dashboard", "Manage your ORIGIN wholesale buyer workspace."),
  component: WholesaleBuyerDashboard,
});
