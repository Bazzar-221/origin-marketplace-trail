import { createFileRoute } from "@tanstack/react-router";
import { AdminOwnerBootstrap } from "@/components/admin/AdminWorkspace";

export const Route = createFileRoute("/admin/bootstrap")({ component: AdminOwnerBootstrap });
