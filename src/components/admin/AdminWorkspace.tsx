import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, ChevronLeft, ChevronRight, CreditCard, LayoutDashboard, LogOut, Menu, PackageCheck, TrendingUp,
  ShieldCheck, ShoppingBag, Store, Truck, Users, X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api-client";
import { ExecutiveDashboard } from "./ExecutiveDashboard";
import { OperationsCenter } from "./OperationsCenter";
import { AdminFinanceModule } from "./AdminFinanceModule";
import { AdminGovernanceModule } from "./AdminGovernanceModule";
import { AdminTradeModule } from "./AdminTradeModule";
import { AdminPlatformModule } from "./AdminPlatformModule";
import {
  CategoriesModule,
  OrdersModule,
  ProductsModule,
  SellerVerificationModule,
  UsersModule,
} from "./MarketplaceModules";
import type { AdminSection, AdminAccess, OverviewData } from "./types";

type Section = Extract<AdminSection, "overview" | "operations" | "users" | "sellers" | "products" | "categories" | "orders" | "payments" | "staff" | "analytics"> | "trade";

const sections: { id: Section; label: string; icon: typeof LayoutDashboard; permission: string }[] = [
  { id: "overview", label: "Executive dashboard", icon: LayoutDashboard, permission: "dashboard:read" },
  { id: "operations", label: "Operations center", icon: Activity, permission: "dashboard:read" },
  { id: "users", label: "Users & accounts", icon: Users, permission: "users.read" },
  { id: "sellers", label: "Seller verification", icon: Store, permission: "sellers.verify" },
  { id: "products", label: "Product review", icon: PackageCheck, permission: "products.review" },
  { id: "categories", label: "Categories & brands", icon: ShoppingBag, permission: "products.review" },
  { id: "orders", label: "Orders", icon: ShoppingBag, permission: "orders.read" },
  { id: "payments", label: "Finance & governance", icon: CreditCard, permission: "finance.read" },
  { id: "staff", label: "Staff & security", icon: ShieldCheck, permission: "governance" },
  { id: "trade", label: "B2B, trust & logistics", icon: Truck, permission: "trade" },
  { id: "analytics", label: "Analytics & platform", icon: TrendingUp, permission: "platform" },
];

export function AdminWorkspace() {
  const [section, setSection] = useState<Section>("overview");
  const [recordId, setRecordId] = useState<string | null>(null);
  const [recordTab, setRecordTab] = useState<string | undefined>();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tokenState, setTokenState] = useState<"checking" | "present" | "missing">("checking");
  const [granularity, setGranularity] = useState<"day" | "week" | "month" | "year">("day");
  const hasToken = tokenState === "present";

  // ---------------------------------------------------------------------------
  // Queries — ALL hooks must come before any conditional returns (Rules of Hooks).
  // ---------------------------------------------------------------------------

  const accessQuery = useQuery({
    queryKey: ["admin-access"],
    queryFn: () => apiRequest<AdminAccess>("/admin/me/access"),
    // Never run on the server or when there is no token — avoids SSR network errors and
    // pointless 401 round-trips that leave the UI stuck on the loading state.
    enabled: hasToken,
    // 4xx errors are authoritative; don't retry them.
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
      return failureCount < 1;
    },
  });

  const permissions = accessQuery.data?.permissions ?? [];
  const visibleSections = sections.filter((item) => permissions.includes("*") || (item.permission === "governance" ? ["staff.manage", "roles.manage", "audit.read", "settings.manage"].some((permission) => permissions.includes(permission)) : item.permission === "trade" ? ["wholesale:read", "content.manage", "disputes.manage", "logistics.manage", "support:read"].some((permission) => permissions.includes(permission)) : item.permission === "platform" ? ["dashboard:read", "settings.manage"].some((permission) => permissions.includes(permission)) : permissions.includes(item.permission)));

  const overviewQuery = useQuery({
    queryKey: ["admin-overview", from, to, granularity],
    queryFn: async () => {
      const response = await apiRequest<OverviewData>(`/admin/overview?from=${from}&to=${to}&granularity=${granularity}`);
      // Older deployed API instances may omit newly added feed collections. Keep
      // those sections empty until the API is upgraded instead of crashing render.
      return {
        ...response,
        alerts: Array.isArray(response?.alerts) ? response.alerts : [],
        trends: {
          ...response?.trends,
          sales: Array.isArray(response?.trends?.sales) ? response.trends.sales : [],
          registrations: Array.isArray(response?.trends?.registrations) ? response.trends.registrations : [],
        },
        ordersByStatus: Array.isArray(response?.ordersByStatus) ? response.ordersByStatus : [],
        sellersByCountry: Array.isArray(response?.sellersByCountry) ? response.sellersByCountry : [],
        productsByCategory: Array.isArray(response?.productsByCategory) ? response.productsByCategory : [],
        topSellers: Array.isArray(response?.topSellers) ? response.topSellers : [],
        recentOrders: Array.isArray(response?.recentOrders) ? response.recentOrders : [],
        recentRegistrations: Array.isArray(response?.recentRegistrations) ? response.recentRegistrations : [],
        recentActivities: Array.isArray(response?.recentActivities) ? response.recentActivities : [],
      };
    },
    enabled:
      hasToken &&
      Boolean(from && to) &&
      !!accessQuery.data &&
      section === "overview" &&
      (permissions.includes("*") || permissions.includes("dashboard:read")),
  });

  // ---------------------------------------------------------------------------
  // Effects — still before conditional returns, after all hooks.
  // ---------------------------------------------------------------------------

  // Keep the first client render identical to SSR. Browser-only session state is
  // read after hydration to avoid rendering different auth messages on each side.
  useEffect(() => {
    setTokenState(sessionStorage.getItem("access_token") ? "present" : "missing");
    const params = new URLSearchParams(window.location.search);
    const initialSection = params.get("section");
    if (initialSection && ["overview", "operations", "users", "sellers", "products", "categories", "orders", "payments", "staff", "trade", "analytics"].includes(initialSection)) {
      setSection(initialSection as Section);
    }
    setRecordId(params.get("record"));
    setRecordTab(params.get("tab") ?? undefined);
    const now = new Date();
    setFrom(new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10));
    setTo(now.toISOString().slice(0, 10));
  }, []);

  // Redirect immediately when no token exists.
  useEffect(() => {
    if (tokenState === "missing") {
      window.location.replace("/admin/login");
    }
  }, [tokenState]);

  // After access data loads, ensure the active section is one the user can see.
  useEffect(() => {
    if (accessQuery.data && !visibleSections.some((item) => item.id === section)) {
      setSection(visibleSections[0]?.id ?? "overview");
    }
  }, [accessQuery.data, section, visibleSections]);

  // ---------------------------------------------------------------------------
  // Early returns — only AFTER all hooks.
  // ---------------------------------------------------------------------------

  // No token: blank state while window.location.replace fires (avoids flash of content).
  if (tokenState === "checking") {
    return (
      <RequestState
        title="Checking administrator access…"
        message="Verifying your secure session and permissions."
      />
    );
  }

  if (!hasToken) {
    return (
      <RequestState
        title="Redirecting to sign in…"
        message="You need an administrator account to access this workspace."
        actionLabel="Go to sign in"
        onAction={() => window.location.replace("/admin/login")}
      />
    );
  }

  if (accessQuery.isPending) {
    return (
      <RequestState
        title="Checking administrator access…"
        message="Verifying your secure session and permissions."
      />
    );
  }

  if (accessQuery.error) {
    const isApiError = accessQuery.error instanceof ApiError;
    const status = isApiError ? (accessQuery.error as ApiError).status : undefined;

    // 401 or non-API error (network failure, TypeError) — treat both as session expired.
    if (status === 401 || !isApiError) {
      // Clear the stale token so the redirect loop is broken.
      sessionStorage.removeItem("access_token");
      sessionStorage.removeItem("refresh_token");
      return (
        <RequestState
          title="Administrator sign-in required"
          message="Your session is missing or expired. Sign in with your password and current authenticator code."
          actionLabel="Go to sign in"
          onAction={() => window.location.replace("/admin/login")}
        />
      );
    }
    if (status === 403) {
      return (
        <RequestState
          title="Access denied"
          message="Your account is authenticated but does not have permission to enter the admin workspace."
        />
      );
    }
    return (
      <RequestState
        title="Admin API unavailable"
        message={`${accessQuery.error.message} — Check the API connection and retry.`}
        actionLabel="Retry"
        onAction={() => void accessQuery.refetch()}
      />
    );
  }

  if (!visibleSections.length) {
    return (
      <RequestState
        title="No admin permissions"
        message="Your account has no dashboard modules assigned. Contact the platform owner."
      />
    );
  }

  // ---------------------------------------------------------------------------
  // Helpers that need act() — defined after all hooks.
  // ---------------------------------------------------------------------------

  function logout() {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("refresh_token");
    window.location.assign("/admin/login");
  }

  function navigate(next: AdminSection, nextRecordId?: string, nextTab?: string) {
    if (!["overview", "operations", "users", "sellers", "products", "categories", "orders", "payments", "staff", "trade", "analytics"].includes(next)) return;
    setSection(next as Section);
    setRecordId(nextRecordId ?? null);
    setRecordTab(nextTab);
    const params = new URLSearchParams({ section: next });
    if (nextRecordId) params.set("record", nextRecordId);
    if (nextTab) params.set("tab", nextTab);
    window.history.replaceState(null, "", `/admin/?${params.toString()}`);
  }

  return (
    <div className="min-h-screen bg-[#f5f6f3] text-[#17231d]">
      {mobileNavOpen && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#171714] px-3 py-5 text-white transition-[width,transform] duration-200 ${sidebarCollapsed ? "w-[76px]" : "w-64"} ${mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className={`mb-8 flex items-center ${sidebarCollapsed ? "justify-center" : "justify-between px-2"}`}>
          <a href="/" title="ORIGIN" className={`text-xl font-semibold tracking-wide ${sidebarCollapsed ? "hidden" : "block"}`}>ORIGIN <span className="block text-[9px] font-medium uppercase tracking-[.24em] text-[#d8bd7d]">Marketplace control</span></a>
          <button type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-2 text-white/60 hover:bg-white/10 lg:hidden"><X size={17} /></button>
          <button type="button" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setSidebarCollapsed((value) => !value)} className="hidden rounded-lg p-2 text-white/60 hover:bg-white/10 lg:block">{sidebarCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}</button>
        </div>
        {!sidebarCollapsed && <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-white/45">Workspace</div>}
        <nav aria-label="Admin workspace" className="space-y-1">
          {visibleSections.map(({ id, label, icon: Icon }) => {
            const pendingCount = id === "operations" ? overviewQuery.data?.totals.opsTotalCount
              : id === "sellers" ? overviewQuery.data?.totals.pendingSellers
                : id === "products" ? overviewQuery.data?.totals.pendingProducts
                  : id === "orders" ? overviewQuery.data?.totals.ordersAwaitingFulfillment : 0;
            return (
            <button key={id} title={sidebarCollapsed ? label : undefined} aria-current={section === id ? "page" : undefined} onClick={() => { setSection(id); setMobileNavOpen(false); }} className={`flex w-full items-center rounded-lg py-3 text-sm transition ${sidebarCollapsed ? "justify-center px-2" : "gap-3 px-3"} ${section === id ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`}>
              <Icon size={17} />{!sidebarCollapsed && <span className="flex-1">{label}</span>}{!sidebarCollapsed && Boolean(pendingCount) && <span className="min-w-5 rounded-full bg-[#c8963e] px-1.5 py-0.5 text-center text-[10px] font-bold text-[#171714]">{pendingCount}</span>}
            </button>
            );
          })}
        </nav>
        <div className={`mt-auto rounded-xl border border-white/10 bg-white/[.04] ${sidebarCollapsed ? "p-2" : "p-4"}`}>
          <div className={`flex items-center text-sm font-semibold ${sidebarCollapsed ? "justify-center" : "gap-2"}`}><ShieldCheck size={16} className="shrink-0 text-[#d8bd7d]" />{!sidebarCollapsed && "Secure workspace"}</div>
          {!sidebarCollapsed && <p className="mt-2 text-xs leading-5 text-white/55">Administrative actions are authorized and recorded by the ORIGIN API.</p>}
          <button title="Sign out" onClick={logout} className={`mt-4 flex items-center text-xs text-white/65 hover:text-white ${sidebarCollapsed ? "justify-center" : "gap-2"}`}><LogOut size={14} />{!sidebarCollapsed && "Sign out"}</button>
        </div>
      </aside>

      <main className={`min-h-screen transition-[padding] ${sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-64"}`}>
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white/95 px-4 py-3 md:px-7">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)} className="rounded-lg border border-stone-200 p-2 text-stone-600 lg:hidden"><Menu size={17} /></button>
            <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#8a7650]">ORIGIN / Administration</p><h1 className="mt-0.5 text-lg font-semibold">{sections.find((item) => item.id === section)?.label}</h1></div>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#edf4ef] px-3 py-2 text-xs font-medium text-[#24583e]"><Activity size={14} />Live marketplace data</div>
        </header>

        <div className="p-4 md:p-7">
          {section === "overview" && <ExecutiveDashboard {...(overviewQuery.data ? { data: overviewQuery.data } : {})} isPending={overviewQuery.isPending} error={overviewQuery.error} onRetry={() => void overviewQuery.refetch()} from={from} to={to} granularity={granularity} onFromChange={setFrom} onToChange={setTo} onGranularityChange={setGranularity} onNavigate={navigate} />}
          {section === "operations" && <OperationsCenter onNavigate={navigate} />}
          {section === "users" && <UsersModule initialRecordId={recordId} canManage={permissions.includes("*") || permissions.includes("users.manage")} />}
          {section === "sellers" && <SellerVerificationModule initialRecordId={recordId} />}
          {section === "products" && <ProductsModule initialRecordId={recordId} />}
          {section === "categories" && <CategoriesModule canManage={permissions.includes("*") || permissions.includes("content.manage")} />}
          {section === "orders" && <OrdersModule initialRecordId={recordId} canManage={permissions.includes("*") || permissions.includes("orders.manage")} />}
          {section === "payments" && <AdminFinanceModule permissions={permissions} initialTab={recordTab} initialRecordId={recordId} />}
          {section === "staff" && <AdminGovernanceModule permissions={permissions} role={accessQuery.data?.role ?? ""} />}
          {section === "trade" && <AdminTradeModule permissions={permissions} canSupportWrite={permissions.includes("*") || permissions.includes("support:write")} initialTab={recordTab} initialRecordId={recordId} />}
          {section === "analytics" && <AdminPlatformModule permissions={permissions} />}
        </div>
      </main>
    </div>
  );
}

function RequestState({ title, message, actionLabel, onAction }: { title: string; message: string; actionLabel?: string; onAction?: () => void }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#f5f6f3] px-5 text-[#17231d]"><section role="status" className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm"><h1 className="text-xl font-semibold">{title}</h1><p className="mt-3 text-sm leading-6 text-stone-600">{message}</p>{actionLabel && onAction && <button onClick={onAction} className="mt-6 rounded-lg bg-[#1c4b34] px-5 py-3 text-sm font-semibold text-white">{actionLabel}</button>}</section></main>;
}

function ErrorBox({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const status = error instanceof ApiError ? error.status : undefined;
  const isUnauthorized = status === 401;
  const isForbidden = status === 403;
  const message = isUnauthorized
    ? "Your administrator session is missing or expired. Sign in again to continue."
    : isForbidden
      ? "Your account does not have permission to view this information."
      : `${error.message} Check the API connection and try again.`;
  return <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"><p>{message}</p>{isUnauthorized ? <a href="/admin/login" className="mt-4 inline-flex rounded-lg bg-[#1c4b34] px-4 py-2 font-semibold text-white">Sign in</a> : !isForbidden && <button onClick={onRetry} className="mt-4 rounded-lg bg-[#1c4b34] px-4 py-2 font-semibold text-white">Retry</button>}</div>;
}

function StaffInvitePanel() {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("USER_ADMIN");
  const [link, setLink] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setLink("");
    try {
      const invite = await apiRequest<{ invitationToken: string; invitationEmailSent: boolean }>("/admin/staff/invitations", {
        method: "POST", body: JSON.stringify({ email, fullName, role, department: role.replaceAll("_", " ") }),
      });
      setLink(`${window.location.origin}/admin/invite?token=${encodeURIComponent(invite.invitationToken)}`);
      setEmailStatus(invite.invitationEmailSent ? "Invitation email accepted by the configured provider." : "Invitation email could not be delivered. Use the secure invitation link below.");
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return <div className="mb-5 rounded-2xl border border-stone-200 bg-white p-5"><h3 className="font-semibold">Invite a staff member</h3><p className="mt-1 text-xs text-stone-500">The secure invite is single-use and expires in 48 hours. Share it through your approved channel.</p><form onSubmit={(event) => void submit(event)} className="mt-4 grid gap-3 md:grid-cols-4"><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Work email" className="rounded-lg border border-stone-200 px-3 py-2 text-sm"/><input required minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Full name" className="rounded-lg border border-stone-200 px-3 py-2 text-sm"/><select value={role} onChange={(event) => setRole(event.target.value)} className="rounded-lg border border-stone-200 px-3 py-2 text-sm">{["PLATFORM_ADMIN", "USER_ADMIN", "PRODUCT_ADMIN", "OPERATIONS_ADMIN", "WAREHOUSE_OPERATOR", "LOGISTICS_MANAGER", "FINANCE_MANAGER", "SUPPORT_AGENT"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select><button disabled={busy} className="rounded-lg bg-[#1f563a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Creating…" : "Create invitation"}</button></form>{error && <p className="mt-3 text-sm text-rose-700">{error}</p>}{link && <div className="mt-4 rounded-lg bg-[#edf4ef] p-3"><div className="text-xs font-semibold text-[#24583e]">{emailStatus}</div><a className="mt-1 block break-all text-sm underline" href={link}>{link}</a></div>}</div>;
}

export function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Fail-closed: default to requiring MFA until the API explicitly confirms
  // that administrator MFA is disabled in a non-production environment.
  useEffect(() => {
    let active = true;
    apiRequest<{ adminMfaEnabled: boolean }>("/auth/admin/config")
      .then((config) => {
        if (active && typeof config?.adminMfaEnabled === "boolean") {
          setMfaRequired(config.adminMfaEnabled);
          if (!config.adminMfaEnabled) setMfaCode("");
        }
      })
      .catch(() => {
        if (active) setMfaRequired(true);
      });
    return () => { active = false; };
  }, []);

  // Do NOT auto-redirect to /admin based on sessionStorage alone.
  // A token in sessionStorage may be expired or revoked.  AdminWorkspace
  // handles that case by clearing the token and sending the user back here.
  // Redirecting from here creates an infinite loop:
  //   /admin → 401 clears token → /admin/login → token exists → /admin → loop

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = mfaRequired ? { email, password, mfaCode } : { email, password };
      const result = await apiRequest<{ accessToken: string; refreshToken: string }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify(payload) },
      );
      sessionStorage.setItem("access_token", result.accessToken);
      sessionStorage.setItem("refresh_token", result.refreshToken);
      // Replace so the browser back-button does not return to the login page
      // after a successful sign-in.
      window.location.replace("/admin/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return <main className="flex min-h-screen items-center justify-center bg-[#f4f5f1] px-4"><form onSubmit={(event) => void submit(event)} className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-xl"><a href="/" className="text-2xl font-semibold tracking-wide text-[#163d2c]">ORIGIN</a><p className="mt-1 text-xs font-semibold uppercase tracking-[.2em] text-[#927749]">Administrator workspace</p><h1 className="mt-8 text-2xl font-semibold">Sign in securely</h1><p className="mt-2 text-sm leading-6 text-stone-500">{mfaRequired ? "Use your invited administrator account and authenticator app." : "Use your invited administrator account to sign in. MFA verification is disabled for local development."}</p><label className="mt-6 block text-sm font-medium">Work email<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-[#39704e]" /></label><label className="mt-4 block text-sm font-medium">Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-[#39704e]" /></label>{mfaRequired && <label className="mt-4 block text-sm font-medium">Authenticator code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, ""))} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3 tracking-[.4em] outline-none focus:border-[#39704e]" /></label>}{error && <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}<button disabled={busy} className="mt-6 w-full rounded-xl bg-[#1c4b34] px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Signing in…" : "Continue to workspace"}</button><p className="mt-4 text-center text-xs text-stone-400">Access is checked by the API on every protected operation.</p><a href="/admin/bootstrap" className="mt-4 block text-center text-xs text-stone-500 underline">Enroll MFA for the existing platform owner</a></form></main>;
}

export function AdminOwnerBootstrap() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [bootstrapToken, setBootstrapToken] = useState("");
  const [result, setResult] = useState<{ email: string; secret: string; otpauthUri: string } | null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try { setResult(await apiRequest("/auth/admin/mfa/bootstrap", { method: "POST", body: JSON.stringify({ email, password, bootstrapToken }) })); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  if (result) return <main className="flex min-h-screen items-center justify-center bg-[#f4f5f1] px-4"><section className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-xl"><h1 className="text-2xl font-semibold">Platform Owner MFA enrolled</h1><p className="mt-2 text-sm text-stone-500">Add the one-time setup key to an authenticator app, then sign in with a current code.</p><code className="mt-5 block break-all rounded-xl bg-stone-100 p-4 text-lg">{result.secret}</code><p className="mt-3 break-all text-xs text-stone-500">{result.otpauthUri}</p><a href="/admin/login" className="mt-6 inline-flex rounded-xl bg-[#1c4b34] px-5 py-3 font-semibold text-white">Go to sign in</a></section></main>;
  return <main className="flex min-h-screen items-center justify-center bg-[#f4f5f1] px-4"><form onSubmit={(event) => void submit(event)} className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl"><h1 className="text-2xl font-semibold">Platform Owner MFA setup</h1><p className="mt-2 text-sm leading-6 text-stone-500">One-time bootstrap for the existing SUPER_ADMIN account. Requires the deployment-only bootstrap token.</p><label className="mt-5 block text-sm">Owner email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3"/></label><label className="mt-4 block text-sm">Password<input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3"/></label><label className="mt-4 block text-sm">Bootstrap token<input required minLength={32} type="password" value={bootstrapToken} onChange={(event) => setBootstrapToken(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3"/></label>{error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}<button disabled={busy} className="mt-6 w-full rounded-xl bg-[#1c4b34] px-4 py-3 font-semibold text-white">{busy ? "Enrolling…" : "Enroll MFA"}</button></form></main>;
}

export function AdminInviteAccept() {
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<{ email: string; role: string; mfa: { secret: string; otpauthUri: string }; message: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("token") ?? "";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const accepted = await apiRequest<typeof result>("/admin/staff/invitations/accept", { method: "POST", body: JSON.stringify({ token, password }) });
      setResult(accepted);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  if (result) return <main className="flex min-h-screen items-center justify-center bg-[#f4f5f1] px-4"><section className="w-full max-w-xl rounded-3xl border border-stone-200 bg-white p-8 shadow-xl"><ShieldCheck size={30} className="text-[#39704e]"/><h1 className="mt-4 text-2xl font-semibold">Secure your administrator access</h1><p className="mt-2 text-sm leading-6 text-stone-500">Your invitation for {result.email} is accepted. Add this secret to an authenticator app now; it will not be shown again.</p><div className="mt-6 rounded-xl bg-stone-100 p-4"><div className="text-xs font-semibold uppercase tracking-wide text-stone-500">One-time MFA setup key</div><code className="mt-2 block break-all text-lg font-semibold tracking-wider">{result.mfa.secret}</code></div><p className="mt-4 break-all text-xs text-stone-500">Authenticator setup URI: {result.mfa.otpauthUri}</p><a href="/admin/login" className="mt-6 inline-flex rounded-xl bg-[#1c4b34] px-5 py-3 font-semibold text-white">Continue to admin sign-in</a></section></main>;
  return <main className="flex min-h-screen items-center justify-center bg-[#f4f5f1] px-4"><form onSubmit={(event) => void submit(event)} className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-xl"><a href="/" className="text-2xl font-semibold tracking-wide text-[#163d2c]">ORIGIN</a><p className="mt-1 text-xs font-semibold uppercase tracking-[.2em] text-[#927749]">Staff invitation</p><h1 className="mt-8 text-2xl font-semibold">Set your password</h1><p className="mt-2 text-sm leading-6 text-stone-500">Use a unique password of at least 12 characters. You will enroll an authenticator app next.</p><label className="mt-6 block text-sm font-medium">New password<input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-[#39704e]" /></label>{error && <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}<button disabled={busy || !token} className="mt-6 w-full rounded-xl bg-[#1c4b34] px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Accepting invitation…" : "Accept invitation"}</button></form></main>;
}
