import { createFileRoute } from "@tanstack/react-router";
import { AdminInviteAccept } from "@/components/admin/AdminWorkspace";

export const Route = createFileRoute("/admin/invite")({ component: AdminInviteAccept });
