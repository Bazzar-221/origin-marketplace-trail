import { createFileRoute } from "@tanstack/react-router";

import { SellerOnboardingPage } from "@/components/account/AccountPages";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/seller/onboarding")({
  head: () => pageMeta("Seller onboarding", "Complete your ORIGIN store profile."),
  component: SellerOnboardingPage,
});
