import { createFileRoute } from "@tanstack/react-router";
import { AdminLogin } from "@/components/admin/AdminWorkspace";

export const Route = createFileRoute("/admin/login")({ component: AdminLogin });
