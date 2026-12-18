import { createFileRoute } from "@tanstack/react-router";

import { SignInPage } from "@/components/account/AccountPages";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/account")({
  head: () => pageMeta("Sign in", "Sign in to your ORIGIN buyer or seller account."),
  component: SignInPage,
});
