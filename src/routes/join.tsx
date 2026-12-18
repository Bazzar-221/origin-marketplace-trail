import { createFileRoute } from "@tanstack/react-router";

import { JoinPage } from "@/components/account/AccountPages";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/join")({
  head: () => pageMeta("Join ORIGIN", "Create a buyer or seller account on ORIGIN."),
  component: JoinPage,
});
