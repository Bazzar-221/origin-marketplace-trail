import { createFileRoute } from "@tanstack/react-router";
import { VerifyEmailPage } from "@/components/account/AccountPages";

export const Route = createFileRoute("/verify-email")({ component: VerifyEmailPage });
