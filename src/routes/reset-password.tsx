import { createFileRoute } from "@tanstack/react-router";
import { PasswordResetPage } from "@/components/account/PasswordResetPage";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => pageMeta("Reset password", "Create a new password for your ORIGIN account."),
  component: PasswordResetPage,
});
