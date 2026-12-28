import { createFileRoute, Outlet } from "@tanstack/react-router";

// This file is a LAYOUT route for /admin/*.
// It renders <Outlet /> so that child routes (/admin/login, /admin/bootstrap,
// /admin/invite) mount their own components. The workspace itself lives in
// admin.index.tsx which renders at exactly /admin.
export const Route = createFileRoute("/admin")({ component: () => <Outlet /> });
