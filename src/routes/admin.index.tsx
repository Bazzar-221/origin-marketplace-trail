import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";

export const Route = createFileRoute("/admin/")({ component: AdminWorkspace });
