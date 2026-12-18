import { createFileRoute } from "@tanstack/react-router";

import { BuyerRegistrationPage } from "@/components/account/AccountPages";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/register/buyer")({
  head: () => pageMeta("Buyer registration", "Create an ORIGIN buyer account."),
  component: BuyerRegistrationPage,
});
