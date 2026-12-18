import { createFileRoute } from "@tanstack/react-router";

import { WholesaleBuyerRegistrationPage } from "@/components/account/WholesaleBuyerRegistration";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/register/wholesale")({
  head: () =>
    pageMeta(
      "Wholesale Buyer Registration",
      "Create an ORIGIN wholesale buyer account for business sourcing and supplier discovery.",
    ),
  component: WholesaleBuyerRegistrationPage,
});
