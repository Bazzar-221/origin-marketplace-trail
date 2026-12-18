import { createFileRoute } from "@tanstack/react-router";

import { SellerRegistrationPage } from "@/components/account/AccountPages";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/register/seller")({
  head: () => pageMeta("Seller registration", "Create an ORIGIN seller account."),
  component: SellerRegistrationPage,
});
