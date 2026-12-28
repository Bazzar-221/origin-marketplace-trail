/**
 * SellerWorkspace — production seller dashboard for ORIGIN.
 *
 * Zero hardcoded data. Every metric, table row, and chart series comes
 * from authenticated backend API calls via seller-api.ts. Fresh/empty
 * accounts render clean empty states rather than placeholder values.
 */
import { useCallback, useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ExternalLink,
  Globe2,
  HelpCircle,
  Key,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  Upload,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccount } from "@/lib/account-context";
import { SellerProductCenter } from "@/components/account/SellerProductCenter";
import { cn } from "@/lib/utils";
import {
  fetchSellerKpis,
  fetchSellerAnalytics,
  fetchSellerOrders,
  fetchSellerProducts,
  fetchSellerCustomers,
  fetchSellerInventory,
  fetchSellerProfile,
  fetchSellerEarnings,
  fetchSellerActivity,
  fetchSellerInsights,
  fetchSellerReadiness,
  fetchSellerVerificationDocuments,
  updateSellerProfile,
  formatMinorUnits,
  formatDate,
  formatDateShort,
  type Period,
  type SellerKpis,
  type SellerAnalytics,
  type SellerOrdersPage,
  type ProductsPage,
  type SellerCustomersPage,
  type InventorySummary,
  type SellerProfile,
  type EarningsData,
  type SellerActivity,
  type SellerInsights,
  type SellerReadiness,
} from "@/lib/seller-api";

// ---------------------------------------------------------------------------
// Design tokens (match ORIGIN brand)
// ---------------------------------------------------------------------------
const C = {
  bg: "#FAF8F3",
  sidebar: "#252525",
  ink: "#1A1A1A",
  muted: "#77736C",
  gold: "#B89552",
  goldLight: "#EAE2D5",
  border: "#E8E2D9",
  forest: "#2C4235",
  cream: "#F5F1E8",
};

// ---------------------------------------------------------------------------
// Generic async data hook
// ---------------------------------------------------------------------------
function useAsync<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
): { data: T | null; loading: boolean; error: string | null; refetch: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    fetcher()
      .then((d) => { if (mounted) { setData(d); setLoading(false); } })
      .catch((e: unknown) => { if (mounted) { setError((e as Error).message ?? "Failed to load"); setLoading(false); } });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  return { data, loading, error, refetch };
}

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------
function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn("rounded-2xl border bg-white p-5 sm:p-6", className)}
      style={{ borderColor: C.border, boxShadow: "0 2px 12px rgba(38,38,38,0.04)" }}
    >
      {children}
    </div>
  );
}

function SectionHeader({
  title, sub, action, onAction,
}: { title: string; sub?: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight" style={{ color: C.ink }}>{title}</h2>
        {sub && <p className="mt-0.5 text-xs" style={{ color: C.muted }}>{sub}</p>}
      </div>
      {action && onAction && (
        <button onClick={onAction} className="flex shrink-0 items-center gap-1 text-xs font-medium hover:underline" style={{ color: C.gold }}>
          {action} <ArrowRight className="size-3" />
        </button>
      )}
    </div>
  );
}

function StatTile({
  label, value, change, note, icon: Icon, loading = false,
}: {
  label: string; value: string; change?: string; note?: string;
  icon: React.ElementType; loading?: boolean;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-xl" style={{ background: C.goldLight, color: C.gold }}>
          <Icon className="size-5" />
        </span>
        {change && (
          <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
            change.startsWith("+") ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600")}>
            <ArrowUpRight className="size-3" /> {change}
          </span>
        )}
      </div>
      <div>
        <p className="text-xs font-medium" style={{ color: C.muted }}>{label}</p>
        {loading
          ? <Skeleton className="mt-1 h-7 w-24" />
          : <p className="mt-1 text-2xl font-semibold tracking-tight" style={{ color: C.ink }}>{value}</p>}
        {note && <p className="mt-0.5 text-[11px]" style={{ color: C.muted }}>{note}</p>}
      </div>
    </Card>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
    APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
    PENDING_PAYMENT: "bg-amber-50 text-amber-700 border-amber-200",
    PENDING: "bg-amber-50 text-amber-700 border-amber-200",
    PENDING_APPROVAL: "bg-blue-50 text-blue-700 border-blue-200",
    UNDER_REVIEW: "bg-blue-50 text-blue-700 border-blue-200",
    PROCESSING: "bg-blue-50 text-blue-700 border-blue-200",
    SHIPPED: "bg-purple-50 text-purple-700 border-purple-200",
    READY_FOR_SHIPMENT: "bg-purple-50 text-purple-700 border-purple-200",
    DRAFT: "bg-zinc-100 text-zinc-600 border-zinc-200",
    REJECTED: "bg-red-50 text-red-600 border-red-200",
    CANCELLED: "bg-red-50 text-red-600 border-red-200",
    ARCHIVED: "bg-zinc-100 text-zinc-500 border-zinc-200",
    SUSPENDED: "bg-orange-50 text-orange-700 border-orange-200",
  };
  const label = status.replace(/_/g, " ");
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
      map[status] ?? "bg-zinc-100 text-zinc-600 border-zinc-200")}>
      {label}
    </span>
  );
}

function EmptyState({ icon: Icon, title, copy }: { icon?: React.ElementType; title: string; copy: string }) {
  const Ic = Icon ?? Package;
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full" style={{ background: C.goldLight, color: C.gold }}>
        <Ic className="size-6" />
      </span>
      <p className="mt-1 text-sm font-semibold" style={{ color: C.ink }}>{title}</p>
      <p className="max-w-xs text-xs leading-5" style={{ color: C.muted }}>{copy}</p>
    </div>
  );
}

function ApiError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  // Classify error for user-friendly messaging
  const isUnauthorized = message.includes("401") || message.toLowerCase().includes("authentication required") || message.toLowerCase().includes("unauthorized");
  const isVerification = message.toLowerCase().includes("seller verification") || message.toLowerCase().includes("approval_required") || message.toLowerCase().includes("seller_approval");
  const isForbidden = !isVerification && (message.includes("403") || message.toLowerCase().includes("forbidden") || message.toLowerCase().includes("permission"));
  const isNotFound = message.includes("404");
  const isNetwork = message.toLowerCase().includes("failed to fetch") || message.toLowerCase().includes("network") || message.toLowerCase().includes("unavailable");

  let displayMessage: string;
  if (isUnauthorized) {
    displayMessage = "Your session has expired. Sign in again to continue.";
  } else if (isVerification) {
    displayMessage = "Complete your seller verification to unlock this feature.";
  } else if (isForbidden) {
    displayMessage = "You don't have permission to view this information.";
  } else if (isNotFound) {
    displayMessage = "This resource is not available.";
  } else if (isNetwork) {
    displayMessage = "Your sales information is temporarily unavailable. Please try again.";
  } else {
    displayMessage = message;
  }

  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <AlertCircle className="size-8 text-red-400" />
      <p className="text-sm font-medium text-red-700">Failed to load</p>
      <p className="text-xs text-red-500 max-w-xs">{displayMessage}</p>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="mt-2 gap-1">
          <RefreshCw className="size-3" /> Retry
        </Button>
      )}
    </div>
  );
}

// Verification status display
function verificationLabel(status: string): { label: string; className: string } {
  const map: Record<string, { label: string; className: string }> = {
    DRAFT: { label: "Not Submitted", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
    PENDING: { label: "Submitted — Awaiting Review", className: "bg-amber-50 text-amber-700 border-amber-200" },
    UNDER_REVIEW: { label: "Under Review", className: "bg-blue-50 text-blue-700 border-blue-200" },
    APPROVED: { label: "Verified", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    REJECTED: { label: "Rejected", className: "bg-red-50 text-red-600 border-red-200" },
    SUSPENDED: { label: "Suspended", className: "bg-orange-50 text-orange-700 border-orange-200" },
  };
  return map[status] ?? { label: status, className: "bg-zinc-100 text-zinc-600 border-zinc-200" };
}

// ---------------------------------------------------------------------------
// 1. DASHBOARD OVERVIEW
// ---------------------------------------------------------------------------
export function SellerOverviewPage({ onNavigate }: { onNavigate: (s: string) => void }) {
  const { account } = useAccount();
  const firstName = (account?.displayName ?? account?.businessName ?? "").split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const [period, setPeriod] = useState<Period>("30d");
  const { data: kpis, loading: kpiLoading, error: kpiError, refetch: refetchKpis } = useAsync(() => fetchSellerKpis());
  const { data: analytics, loading: analyticsLoading, error: analyticsError } = useAsync(
    () => fetchSellerAnalytics(period), [period]
  );
  const { data: orders, loading: ordersLoading, error: ordersError } = useAsync(
    () => fetchSellerOrders(1, 5)
  );

  // Compute profile completion % from readiness API (real DB state)
  const { data: readiness } = useAsync(() => fetchSellerReadiness());

  // Chart: aggregate analytics series into display-friendly data
  const chartData = analytics?.series.map((s) => ({
    date: formatDateShort(s.date),
    revenue: Number(s.revenueMinorUnits) / 100,
    orders: s.orders,
  })) ?? [];

  const verStatus = kpis?.seller.verificationStatus ?? "DRAFT";
  const { label: vLabel, className: vClass } = verificationLabel(verStatus);

  return (
    <>
      {/* Hero banner */}
      <div
        className="relative mb-6 overflow-hidden rounded-2xl"
        style={{ background: "linear-gradient(135deg, #1a1a1a 0%, #2C4235 100%)", minHeight: 180 }}
      >
        <div
          className="absolute inset-y-0 right-0 w-1/3 opacity-30 bg-cover bg-center rounded-r-2xl hidden sm:block"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80')" }}
        />
        <div className="relative z-10 p-7 sm:p-9">
          <p className="text-sm font-medium text-white/60">Your ORIGIN business workspace</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-white">
            {greeting}, {firstName}!
          </h1>
          <p className="mt-2 max-w-md text-sm italic text-amber-200/80">
            Showcase your craft. Reach global buyers. Grow your business.
          </p>
          {kpiLoading ? (
            <Skeleton className="mt-4 h-6 w-32 bg-white/10" />
          ) : (
            <span
              className={cn("mt-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", vClass)}
            >
              <ShieldCheck className="size-3" /> {vLabel}
            </span>
          )}
        </div>
      </div>

      {/* Setup readiness (only shown if incomplete) */}
      {readiness && readiness.completionPct < 100 && (
        <Card className="mb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: C.gold }}>
              <CheckCircle2 className="size-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: C.muted }}>Business Readiness</p>
                  <h3 className="text-base font-semibold mt-0.5">Complete your business setup</h3>
                  <p className="text-xs mt-0.5" style={{ color: C.muted }}>
                    Finish your profile, verification, and add products to start selling globally.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xl font-bold" style={{ color: C.forest }}>{readiness.completionPct}%</p>
                  <p className="text-[11px]" style={{ color: C.muted }}>{readiness.doneCount} of {readiness.totalCount} steps</p>
                </div>
              </div>
              <Progress value={readiness.completionPct} className="mt-3 h-2" />
            </div>
            <Button onClick={() => onNavigate("Business Profile")} className="shrink-0 rounded-full" style={{ background: C.ink, color: "#fff" }}>
              Continue Setup →
            </Button>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {readiness.steps.filter((s) => !s.done).map((step) => (
              <li key={step.key} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: C.border }}>
                <span className="size-1.5 rounded-full bg-amber-400 shrink-0" />
                {step.label}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* KPI tiles */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total Sales"
          value={kpis ? formatMinorUnits(kpis.finance.totalSalesMinorUnits, kpis.finance.currency) : "$0.00"}
          note="Lifetime revenue"
          icon={TrendingUp}
          loading={kpiLoading}
        />
        <StatTile
          label="Active Products"
          value={kpis ? String(kpis.products.active) : "0"}
          note={kpis ? `${kpis.products.pendingApproval} pending approval` : "No products yet"}
          icon={Package}
          loading={kpiLoading}
        />
        <StatTile
          label="Total Orders"
          value={kpis ? String(kpis.orders.total) : "0"}
          note={kpis ? `${kpis.orders.pending} awaiting action` : "No orders yet"}
          icon={ShoppingCart}
          loading={kpiLoading}
        />
        <StatTile
          label="Total Customers"
          value={kpis ? String(kpis.customers.total) : "0"}
          note="Distinct buyers"
          icon={Users}
          loading={kpiLoading}
        />
      </div>

      {kpiError && <ApiError message={kpiError} onRetry={refetchKpis} />}

      {/* Chart + Recent Orders */}
      <div className="mb-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <SectionHeader title="Revenue Over Time" sub="Daily revenue from confirmed orders" />
            <div className="flex gap-1 shrink-0">
              {(["7d", "30d", "90d", "12m"] as Period[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                    period === p ? "text-white" : "text-zinc-500 hover:bg-zinc-100")}
                  style={period === p ? { background: C.gold } : {}}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          {analyticsLoading && <Skeleton className="h-56 w-full rounded-xl" />}
          {analyticsError && <ApiError message={analyticsError} />}
          {!analyticsLoading && !analyticsError && (
            chartData.every((d) => d.revenue === 0) ? (
              <EmptyState icon={TrendingUp} title="No revenue data yet" copy="Revenue data will appear here once your first order is paid." />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={C.gold} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={C.gold} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                    <Tooltip formatter={(v: number) => [formatMinorUnits(v * 100), "Revenue"]} />
                    <Area type="monotone" dataKey="revenue" stroke={C.gold} strokeWidth={2} fill="url(#sg)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )
          )}
        </Card>

        <Card>
          <SectionHeader title="Recent Orders" action="View All" onAction={() => onNavigate("Orders")} />
          {ordersLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>}
          {ordersError && <ApiError message={ordersError} />}
          {!ordersLoading && !ordersError && (!orders?.items.length ? (
            <EmptyState icon={ShoppingCart} title="No orders yet" copy="When buyers place orders, they will appear here." />
          ) : (
            <div className="space-y-2.5">
              {orders.items.map((o) => (
                <div key={o.id} className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: C.border }}>
                  <div className="size-10 shrink-0 rounded-lg bg-cover bg-center"
                    style={{ background: `linear-gradient(135deg, ${C.goldLight} 0%, #d4bfa0 100%)` }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">#{o.orderId.slice(-8).toUpperCase()}</p>
                    <p className="text-[11px]" style={{ color: C.muted }}>
                      {formatDate(o.placedAt)} · {formatMinorUnits(o.subtotalMinorUnits, o.currency)}
                    </p>
                  </div>
                  <StatusPill status={o.status} />
                </div>
              ))}
            </div>
          ))}
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <SectionHeader title="Quick Actions" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Add Product", icon: Plus, nav: "Products & Catalog" },
            { label: "Manage Inventory", icon: Package, nav: "Inventory" },
            { label: "View Analytics", icon: BarChart3, nav: "Sales Analytics" },
            { label: "Track Shipments", icon: Truck, nav: "Shipping Tracking" },
          ].map(({ label, icon: Icon, nav }) => (
            <button key={label} onClick={() => onNavigate(nav)}
              className="flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition-colors hover:bg-[#FAF8F3]"
              style={{ borderColor: C.border }}>
              <span className="grid size-10 place-items-center rounded-xl" style={{ background: C.goldLight, color: C.gold }}>
                <Icon className="size-5" />
              </span>
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------
// Profile form interface (used by BusinessProfilePage)
// ---------------------------------------------------------------------------
interface ProfileForm {
  businessName: string;
  description: string;
  city: string;
  region: string;
  websiteUrl: string;
  phone: string;
  storyTitle: string;
  storyBody: string;
  craftingTechniques: string;
  materialsUsed: string;
  slug: string;
}

const EMPTY_FORM: ProfileForm = {
  businessName: "", description: "", city: "", region: "",
  websiteUrl: "", phone: "", storyTitle: "", storyBody: "",
  craftingTechniques: "", materialsUsed: "", slug: "",
};

// ---------------------------------------------------------------------------
// 2. BUSINESS PROFILE
// ---------------------------------------------------------------------------
export function BusinessProfilePage({ onNavigate }: { onNavigate: (s: string) => void }) {
  const { account } = useAccount();
  const { data: profile, loading, error, refetch } = useAsync(() => fetchSellerProfile());
  const { data: kpis, loading: kpiLoading } = useAsync(() => fetchSellerKpis());
  const { data: products } = useAsync(() => fetchSellerProducts(1, 4));

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);

  useEffect(() => {
    if (profile && !editing) {
      setForm({
        businessName: profile.businessName ?? "",
        description: profile.description ?? "",
        city: profile.city ?? "",
        region: profile.region ?? "",
        websiteUrl: profile.websiteUrl ?? "",
        phone: profile.phone ?? "",
        storyTitle: profile.storyTitle ?? "",
        storyBody: profile.storyBody ?? "",
        craftingTechniques: profile.craftingTechniques ?? "",
        materialsUsed: profile.materialsUsed ?? "",
        slug: profile.slug ?? "",
      });
    }
  }, [profile, editing]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSellerProfile(form);
      toast.success("Business profile updated.");
      setEditing(false);
      refetch();
    } catch (e: unknown) {
      toast.error((e as Error).message ?? "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="space-y-4">
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
  if (error) return <ApiError message={error} onRetry={refetch} />;

  const verStatus = profile?.verificationStatus ?? "DRAFT";
  const { label: vLabel, className: vClass } = verificationLabel(verStatus);
  const isVerified = verStatus === "APPROVED";

  const field = (key: keyof ProfileForm) => (editing
    ? <Input value={form[key] ?? ""} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} className="mt-0.5 h-8 text-sm" />
    : <span className="font-medium text-right truncate">{form[key] || <span className="italic text-zinc-400">Not provided</span>}</span>
  );

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color: C.muted }}>My Business / Business Profile</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Business Profile</h1>
          <p className="mt-1 text-sm" style={{ color: C.muted }}>Manage your brand, tell your story, and grow globally.</p>
        </div>
        {editing ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditing(false)} className="shrink-0 rounded-xl gap-1">
              <X className="size-4" /> Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="shrink-0 rounded-xl gap-1" style={{ background: C.gold, color: "#252525" }}>
              <Save className="size-4" /> {saving ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        ) : (
          <Button onClick={() => setEditing(true)} className="shrink-0 rounded-xl gap-1" style={{ background: C.gold, color: "#252525" }}>
            <Pencil className="size-4" /> Edit Profile
          </Button>
        )}
      </div>

      {/* Hero card */}
      <Card className="mb-5 overflow-hidden p-0">
        <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-start"
          style={{ background: "linear-gradient(to right, #fff 60%, #F5F1E8 100%)" }}>
          {/* Logo */}
          <div className="relative shrink-0 flex size-28 items-center justify-center rounded-2xl text-white font-display text-sm font-bold text-center leading-tight p-2"
            style={{ background: profile?.logoUrl ? undefined : C.ink }}>
            {profile?.logoUrl
              ? <img src={profile.logoUrl} alt="logo" className="size-full object-cover rounded-2xl" />
              : <div className="text-center">
                  <div className="mx-auto mb-1 grid size-10 place-items-center rounded-full" style={{ background: C.gold }}>
                    <Building2 className="size-5" style={{ color: C.ink }} />
                  </div>
                  <span className="text-[10px] text-white/80">{profile?.businessName || "Your Business"}</span>
                </div>
            }
          </div>

          <div className="relative z-10 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-bold">{profile?.businessName || "Business name: Not provided"}</h2>
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", vClass)}>
                <ShieldCheck className="size-3" /> {vLabel}
              </span>
            </div>
            <p className="mt-1 text-sm" style={{ color: C.muted }}>
              {profile?.sellerType?.replace(/_/g, " ")} · {profile?.country}
            </p>
            {profile?.description
              ? <p className="mt-3 text-sm leading-6 max-w-lg" style={{ color: C.ink }}>{profile.description}</p>
              : <p className="mt-3 text-sm italic" style={{ color: C.muted }}>Description: Not provided</p>
            }
          </div>

          {profile?.slug ? (
            <a
              href={`/shop/${profile.slug}`}
              className="relative z-10 shrink-0 inline-flex items-center gap-1 rounded-xl border px-4 py-2 text-sm font-medium transition-colors hover:bg-[#FAF8F3]"
              style={{ borderColor: C.border }}
            >
              View Storefront <ExternalLink className="size-4" />
            </a>
          ) : null}
        </div>

        {/* Status bar */}
        <div className="grid grid-cols-2 divide-x divide-y border-t sm:grid-cols-4 sm:divide-y-0" style={{ borderColor: C.border }}>
          {[
            { label: "Account Status", value: profile?.isActive ? "Active" : "Inactive", status: profile?.isActive ? "ACTIVE" : "DRAFT" },
            { label: "Verification", value: vLabel, status: verStatus },
            { label: "Products Listed", value: kpiLoading ? "…" : String(kpis?.products.total ?? 0), status: "ACTIVE" },
            { label: "Storefront", value: profile?.slug ? "Published" : "Not set up", status: profile?.slug ? "ACTIVE" : "DRAFT" },
          ].map(({ label, value, status }) => (
            <div key={label} className="flex items-center gap-3 p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: C.goldLight, color: C.gold }}>
                <Store className="size-4" />
              </span>
              <div>
                <p className="text-xs" style={{ color: C.muted }}>{label}</p>
                <div className="mt-0.5">
                  <StatusPill status={status} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1fr_1fr]">
        {/* Business Details (editable) */}
        <Card>
          <SectionHeader title="Business Details" />
          <div className="space-y-3 text-sm">
            {([
              { label: "Business Name", key: "businessName" },
              { label: "City", key: "city" },
              { label: "Region / State", key: "region" },
              { label: "Website", key: "websiteUrl" },
              { label: "Phone", key: "phone" },
              { label: "Store slug", key: "slug" },
            ] as { label: string; key: keyof ProfileForm }[]).map(({ label, key }) => (
              <div key={key} className="flex items-start justify-between gap-3 border-b pb-2" style={{ borderColor: C.border }}>
                <span className="shrink-0 w-32" style={{ color: C.muted }}>{label}</span>
                {field(key)}
              </div>
            ))}
            <div className="flex items-start justify-between gap-3 border-b pb-2" style={{ borderColor: C.border }}>
              <span className="shrink-0 w-32" style={{ color: C.muted }}>Country</span>
              <span className="font-medium">{profile?.country || account?.country || "Not set"}</span>
            </div>
            <div className="flex items-start justify-between gap-3 border-b pb-2" style={{ borderColor: C.border }}>
              <span className="shrink-0 w-32" style={{ color: C.muted }}>Email</span>
              <span className="font-medium truncate">{account?.email || "—"}</span>
            </div>
          </div>
        </Card>

        {/* Brand Story */}
        <Card>
          <SectionHeader title="Brand Story" />
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>Story Title</label>
              {editing
                ? <Input value={form.storyTitle ?? ""} onChange={(e) => setForm((f) => ({ ...f, storyTitle: e.target.value }))} className="text-sm" />
                : <p className={cn("text-sm font-semibold", !form.storyTitle && "italic text-zinc-400")}>{form.storyTitle || "Not provided"}</p>
              }
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>About Your Craft</label>
              {editing
                ? <textarea
                    value={form.storyBody ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, storyBody: e.target.value }))}
                    rows={4}
                    className="w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm leading-6"
                  />
                : <p className={cn("text-sm leading-6", !form.storyBody && "italic text-zinc-400")}>{form.storyBody || "Not provided"}</p>
              }
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>Crafting Techniques</label>
              {editing
                ? <Input value={form.craftingTechniques ?? ""} onChange={(e) => setForm((f) => ({ ...f, craftingTechniques: e.target.value }))} className="text-sm" />
                : <p className={cn("text-sm", !form.craftingTechniques && "italic text-zinc-400")}>{form.craftingTechniques || "Not provided"}</p>
              }
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>Materials Used</label>
              {editing
                ? <Input value={form.materialsUsed ?? ""} onChange={(e) => setForm((f) => ({ ...f, materialsUsed: e.target.value }))} className="text-sm" />
                : <p className={cn("text-sm", !form.materialsUsed && "italic text-zinc-400")}>{form.materialsUsed || "Not provided"}</p>
              }
            </div>
          </div>
        </Card>
      </div>

      {/* Products preview */}
      <Card className="mb-5">
        <SectionHeader title="Your Products" action="View All" onAction={() => onNavigate("Products & Catalog")} />
        {!products?.items.length ? (
          <EmptyState icon={Package} title="No products added yet" copy="Start listing your products to reach global buyers." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {products.items.map((p) => (
              <div key={p.id} className="overflow-hidden rounded-xl border" style={{ borderColor: C.border }}>
                <div className="aspect-square bg-cover bg-center relative overflow-hidden"
                  style={{ background: `linear-gradient(135deg, ${C.goldLight} 0%, #d4bfa0 100%)` }}>
                  {p.images?.[0]?.url
                    ? <img src={p.images[0].url} alt={p.name} className="size-full object-cover" />
                    : <div className="flex h-full items-center justify-center"><Package className="size-8" style={{ color: C.gold }} /></div>
                  }
                </div>
                <div className="p-2.5">
                  <StatusPill status={p.status} />
                  <p className="mt-1 text-xs font-semibold truncate">{p.name}</p>
                  <p className="text-xs" style={{ color: C.muted }}>
                    {formatMinorUnits(p.wholesalePriceMinorUnits, p.priceCurrency)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------
// 3. PRODUCTS & CATALOG
export function ProductsCatalogPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) { return <SellerProductCenter />; }

// 4. INVENTORY
// ---------------------------------------------------------------------------
export function InventoryPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) {
  const { data, loading, error, refetch } = useAsync(() => fetchSellerInventory());

  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-medium" style={{ color: C.muted }}>My Business / Inventory</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Inventory</h1>
        <p className="mt-1 text-sm" style={{ color: C.muted }}>Track stock levels, reserved quantities, and low-stock alerts.</p>
      </div>

      {loading && <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>}
      {error && <ApiError message={error} onRetry={refetch} />}
      {!loading && !error && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Total Products" value={String(data?.totalProducts ?? 0)} icon={Package} note="In inventory" />
            <StatTile label="On Hand" value={String(data?.totalOnHand ?? 0)} icon={TrendingUp} note="Total units" />
            <StatTile label="Reserved" value={String(data?.totalReserved ?? 0)} icon={ShoppingCart} note="In active orders" />
            <StatTile label="Low Stock" value={String(data?.lowStockCount ?? 0)} icon={AlertCircle} note="Below reorder point" />
          </div>

          {!data?.items.length ? (
            <Card><EmptyState icon={Package} title="No inventory data yet" copy="Inventory will appear here once you have products with stock set." /></Card>
          ) : (
            <Card className="p-0 overflow-hidden">
              {data.lowStockCount > 0 && (
                <div className="flex items-center gap-3 p-4 border-b bg-amber-50/50" style={{ borderColor: C.border }}>
                  <AlertCircle className="size-4 text-amber-600 shrink-0" />
                  <p className="text-sm font-medium text-amber-800">
                    {data.lowStockCount} product{data.lowStockCount > 1 ? "s are" : " is"} at or below the reorder point.
                  </p>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left" style={{ borderColor: C.border, background: C.bg }}>
                      <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Product</th>
                      <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>On Hand</th>
                      <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Reserved</th>
                      <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Available</th>
                      <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Reorder Point</th>
                      <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.productId} className={cn("border-b hover:bg-[#FAF8F3]", item.isLowStock && "bg-amber-50/30")} style={{ borderColor: C.border }}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="size-9 shrink-0 rounded-lg overflow-hidden" style={{ background: `linear-gradient(135deg, ${C.goldLight}, #d4bfa0)` }}>
                              {item.imageUrl ? <img src={item.imageUrl} alt="" className="size-full object-cover" /> : <div className="flex h-full items-center justify-center"><Package className="size-3" style={{ color: C.gold }} /></div>}
                            </div>
                            <span className="font-medium truncate max-w-[160px]">{item.productName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">{item.quantityOnHand}</td>
                        <td className="px-4 py-3">{item.quantityReserved}</td>
                        <td className={cn("px-4 py-3 font-semibold", item.quantityAvailable <= 0 ? "text-red-600" : item.isLowStock ? "text-amber-600" : "text-emerald-600")}>
                          {item.quantityAvailable}
                        </td>
                        <td className="px-4 py-3">{item.reorderPoint ?? <span className="italic text-zinc-400">Not set</span>}</td>
                        <td className="px-4 py-3">
                          {item.isLowStock
                            ? <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700"><AlertCircle className="size-3" /> Low stock</span>
                            : <span className="text-xs font-medium text-emerald-700">In stock</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 5. ORDERS
// ---------------------------------------------------------------------------
export function SellerOrdersPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const { data, loading, error, refetch } = useAsync(
    () => fetchSellerOrders(page, 20, statusFilter || undefined),
    [page, statusFilter]
  );

  const statuses = [
    { label: "All", value: "" },
    { label: "Pending Payment", value: "PENDING_PAYMENT" },
    { label: "Paid", value: "PAID" },
    { label: "Processing", value: "PROCESSING" },
    { label: "Shipped", value: "SHIPPED" },
    { label: "Delivered", value: "DELIVERED" },
    { label: "Cancelled", value: "CANCELLED" },
  ];

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color: C.muted }}>Sales & Customers / Orders</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Orders</h1>
          <p className="mt-1 text-sm" style={{ color: C.muted }}>Manage buyer orders and fulfillment.</p>
        </div>
      </div>

      {/* Status filter tabs */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {statuses.map(({ label, value }) => (
          <button
            key={value}
            onClick={() => { setStatusFilter(value); setPage(1); }}
            className={cn("rounded-full px-3 py-1 text-xs font-medium transition-colors",
              statusFilter === value ? "text-white" : "bg-white border text-zinc-500 hover:bg-zinc-50")}
            style={statusFilter === value ? { background: C.gold } : { borderColor: C.border }}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>}
      {error && <ApiError message={error} onRetry={refetch} />}
      {!loading && !error && !data?.items.length && (
        <Card><EmptyState icon={ShoppingCart} title="No orders yet" copy={statusFilter ? `No orders with status "${statusFilter}".` : "When buyers place orders, they will appear here."} /></Card>
      )}
      {!loading && !error && !!data?.items.length && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left" style={{ borderColor: C.border, background: C.bg }}>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Order</th>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Buyer</th>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Items</th>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Total</th>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Your Earnings</th>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Date</th>
                  <th className="px-4 py-3 font-semibold text-xs" style={{ color: C.muted }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id} className="border-b hover:bg-[#FAF8F3]" style={{ borderColor: C.border }}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">#{o.orderId.slice(-8).toUpperCase()}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium truncate max-w-[140px]">{o.buyer.name}</p>
                      <p className="text-[11px]" style={{ color: C.muted }}>{o.buyer.country}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs">{o.lineItems.length} item{o.lineItems.length > 1 ? "s" : ""}</p>
                      {o.lineItems[0] && <p className="text-[11px] truncate max-w-[120px]" style={{ color: C.muted }}>{o.lineItems[0].name}</p>}
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatMinorUnits(o.subtotalMinorUnits, o.currency)}</td>
                    <td className="px-4 py-3 text-emerald-700 font-semibold">{formatMinorUnits(o.sellerEarningsMinorUnits, o.currency)}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: C.muted }}>{formatDate(o.placedAt)}</td>
                    <td className="px-4 py-3"><StatusPill status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t" style={{ borderColor: C.border }}>
              <p className="text-xs" style={{ color: C.muted }}>
                Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total} orders
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= data.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 6. SALES & CUSTOMERS (combined view)
// ---------------------------------------------------------------------------
export function SalesCustomersPage({ onNavigate }: { onNavigate: (s: string) => void }) {
  const [period, setPeriod] = useState<Period>("30d");
  const { data: analytics, loading: analyticsLoading, error: analyticsError } = useAsync(
    () => fetchSellerAnalytics(period), [period]
  );
  const { data: kpis, loading: kpiLoading } = useAsync(() => fetchSellerKpis());
  const { data: customers, loading: cusLoading, error: cusError, refetch: refetchCus } = useAsync(
    () => fetchSellerCustomers(1, 10)
  );

  const chartData = analytics?.series.map((s) => ({
    date: formatDateShort(s.date),
    revenue: Number(s.revenueMinorUnits) / 100,
    orders: s.orders,
  })) ?? [];

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color: C.muted }}>Sales & Customers</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Sales & Customers</h1>
          <p className="mt-1 text-sm" style={{ color: C.muted }}>Manage orders, connect with buyers, and grow your global customer base.</p>
        </div>
        <div className="flex gap-1 shrink-0">
          {(["7d", "30d", "90d", "12m"] as Period[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                period === p ? "text-white" : "text-zinc-500 hover:bg-zinc-100")}
              style={period === p ? { background: C.gold } : {}}>
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total Orders" value={kpis ? String(kpis.orders.total) : "0"} note="All time" icon={ShoppingCart} loading={kpiLoading} />
        <StatTile label="Total Revenue" value={kpis ? formatMinorUnits(kpis.finance.totalSalesMinorUnits, kpis.finance.currency) : "$0.00"} icon={CircleDollarSign} loading={kpiLoading} />
        <StatTile label="Total Customers" value={kpis ? String(kpis.customers.total) : "0"} note="Distinct buyers" icon={Users} loading={kpiLoading} />
        <StatTile label="Pending Orders" value={kpis ? String(kpis.orders.pending) : "0"} note="Awaiting action" icon={Briefcase} loading={kpiLoading} />
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        {/* Sales chart */}
        <Card>
          <SectionHeader title="Sales Performance" action="View All Orders" onAction={() => onNavigate("Orders")} />
          {analyticsLoading && <Skeleton className="h-56 w-full rounded-xl" />}
          {analyticsError && <ApiError message={analyticsError} />}
          {!analyticsLoading && !analyticsError && (
            chartData.every((d) => d.revenue === 0) ? (
              <EmptyState icon={TrendingUp} title="No sales data yet" copy="Revenue data will appear here once your first order is paid." />
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={C.gold} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={C.gold} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                    <Tooltip formatter={(v: number) => [formatMinorUnits(v * 100), "Revenue"]} />
                    <Area type="monotone" dataKey="revenue" stroke={C.gold} strokeWidth={2} fill="url(#sg2)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )
          )}
        </Card>

        {/* Order status breakdown */}
        <Card>
          <SectionHeader title="Orders by Status" />
          {analyticsLoading && <Skeleton className="h-56 rounded-xl" />}
          {!analyticsLoading && analytics?.ordersByStatus.some((s) => s.count > 0) ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.ordersByStatus.filter((s) => s.count > 0)} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="status" tick={{ fontSize: 9 }} tickFormatter={(v: string) => v.replace(/_/g, " ").slice(0, 8)} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => [v, "Orders"]} labelFormatter={(l: string) => l.replace(/_/g, " ")} />
                  <Bar dataKey="count" fill={C.gold} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : !analyticsLoading ? (
            <EmptyState icon={BarChart3} title="No order data" copy="Order status breakdown will appear here once you receive orders." />
          ) : null}
        </Card>
      </div>

      {/* Customers table */}
      <Card>
        <SectionHeader title="Your Customers" action="View All" onAction={() => onNavigate("Customers")} />
        {cusLoading && <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>}
        {cusError && <ApiError message={cusError} onRetry={refetchCus} />}
        {!cusLoading && !cusError && !customers?.items.length && (
          <EmptyState icon={Users} title="No customers yet" copy="Customers will appear here once buyers complete orders from your store." />
        )}
        {!cusLoading && !cusError && !!customers?.items.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left" style={{ borderColor: C.border }}>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Customer</th>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Country</th>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Orders</th>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Total Spent</th>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Last Order</th>
                </tr>
              </thead>
              <tbody>
                {customers.items.map((c) => (
                  <tr key={c.id} className="border-b hover:bg-[#FAF8F3]" style={{ borderColor: C.border }}>
                    <td className="py-2 pr-4">
                      <p className="font-medium">{c.name}</p>
                      <p className="text-[11px]" style={{ color: C.muted }}>{c.email}</p>
                    </td>
                    <td className="py-2 pr-4 text-xs">{c.country}</td>
                    <td className="py-2 pr-4 font-semibold">{c.orderCount}</td>
                    <td className="py-2 pr-4 font-semibold">{formatMinorUnits(c.totalSpentMinorUnits, c.currency)}</td>
                    <td className="py-2 pr-4 text-xs" style={{ color: C.muted }}>
                      {c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------
// 7. FINANCE & GROWTH (Earnings & Payments)
// ---------------------------------------------------------------------------
export function FinanceGrowthPage({ onNavigate }: { onNavigate: (s: string) => void }) {
  const { data: kpis, loading: kpiLoading, error: kpiError } = useAsync(() => fetchSellerKpis());
  const { data: profile } = useAsync(() => fetchSellerProfile());
  const { data: earnings, loading: earnLoading, error: earnError, refetch: refetchEarnings } = useAsync(
    () => profile?.id ? fetchSellerEarnings(profile.id) : Promise.resolve(null),
    [profile?.id]
  );
  const [period, setPeriod] = useState<Period>("30d");
  const { data: analytics } = useAsync(() => fetchSellerAnalytics(period), [period]);

  const chartData = analytics?.series.map((s) => ({
    date: formatDateShort(s.date),
    earnings: Number(s.earningsMinorUnits) / 100,
  })) ?? [];

  const currency = kpis?.finance.currency ?? "USD";
  const totalEarnings = kpis?.finance.totalEarningsMinorUnits ?? "0";
  const totalSales = kpis?.finance.totalSalesMinorUnits ?? "0";
  const pendingPayout = kpis?.finance.pendingPayoutMinorUnits ?? "0";

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color: C.muted }}>Finance & Growth / Earnings & Payments</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Earnings & Payments</h1>
          <p className="mt-1 text-sm" style={{ color: C.muted }}>Track your earnings, commissions, and payout history.</p>
        </div>
        <div className="flex gap-1 shrink-0">
          {(["7d", "30d", "90d", "12m"] as Period[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                period === p ? "text-white" : "text-zinc-500 hover:bg-zinc-100")}
              style={period === p ? { background: C.gold } : {}}>
              {p}
            </button>
          ))}
        </div>
      </div>

      {kpiError && <ApiError message={kpiError} />}

      {/* KPI tiles */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total Sales"
          value={kpiLoading ? "…" : formatMinorUnits(totalSales, currency)}
          note="Gross revenue from orders"
          icon={TrendingUp}
          loading={kpiLoading}
        />
        <StatTile
          label="Net Earnings"
          value={kpiLoading ? "…" : formatMinorUnits(totalEarnings, currency)}
          note="After platform commission"
          icon={Wallet}
          loading={kpiLoading}
        />
        <StatTile
          label="Pending Payout"
          value={kpiLoading ? "…" : formatMinorUnits(pendingPayout, currency)}
          note="Available for withdrawal"
          icon={CircleDollarSign}
          loading={kpiLoading}
        />
        <StatTile
          label="Total Orders"
          value={kpiLoading ? "…" : String(kpis?.orders.total ?? 0)}
          note={`${kpis?.orders.completed ?? 0} completed`}
          icon={ShoppingCart}
          loading={kpiLoading}
        />
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        {/* Earnings chart */}
        <Card>
          <SectionHeader title="Earnings Over Time" sub="Net earnings after platform commission" />
          {chartData.every((d) => d.earnings === 0) ? (
            <EmptyState icon={Wallet} title="No earnings data yet" copy="Earnings data will appear here once your first order is completed." />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={C.forest} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={C.forest} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                  <Tooltip formatter={(v: number) => [formatMinorUnits(v * 100, currency), "Earnings"]} />
                  <Area type="monotone" dataKey="earnings" stroke={C.forest} strokeWidth={2} fill="url(#eg)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Summary card */}
        <Card>
          <SectionHeader title="Financial Summary" />
          {kpiLoading ? (
            <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 rounded" />)}</div>
          ) : (
            <div className="space-y-3 text-sm">
              {[
                { label: "Gross Sales", value: formatMinorUnits(totalSales, currency) },
                { label: "Platform Commission", value: formatMinorUnits(String(BigInt(totalSales) - BigInt(totalEarnings)), currency) },
                { label: "Net Earnings", value: formatMinorUnits(totalEarnings, currency), bold: true },
                { label: "Pending Payout", value: formatMinorUnits(pendingPayout, currency), highlight: true },
              ].map(({ label, value, bold, highlight }) => (
                <div key={label} className="flex items-center justify-between gap-3 border-b pb-2" style={{ borderColor: C.border }}>
                  <span style={{ color: C.muted }}>{label}</span>
                  <span className={cn("font-medium", bold && "font-bold text-base", highlight && "text-emerald-700 font-bold")}>{value}</span>
                </div>
              ))}
            </div>
          )}
          {Number(pendingPayout) > 0 && (
            <div className="mt-4 rounded-xl border p-3" style={{ borderColor: C.border, background: C.goldLight }}>
              <p className="text-xs font-medium" style={{ color: C.muted }}>Payout requests</p>
              <p className="mt-1 text-xs" style={{ color: C.ink }}>
                Contact support or use the payout portal to request a withdrawal of your available balance.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Transaction ledger */}
      <Card>
        <SectionHeader title="Transaction History" />
        {earnLoading && <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>}
        {earnError && <ApiError message={earnError} onRetry={refetchEarnings} />}
        {!earnLoading && !earnError && !earnings?.entries.length && (
          <EmptyState icon={CircleDollarSign} title="No transactions yet" copy="Your earning transactions will appear here once orders are paid." />
        )}
        {!earnLoading && !earnError && !!earnings?.entries.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left" style={{ borderColor: C.border }}>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Date</th>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Description</th>
                  <th className="py-2 pr-4 font-semibold text-xs" style={{ color: C.muted }}>Type</th>
                  <th className="py-2 pr-4 font-semibold text-xs text-right" style={{ color: C.muted }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {earnings.entries.map((entry) => {
                  const amount = Number(entry.amountMinorUnits) / 100;
                  const isCredit = amount > 0;
                  return (
                    <tr key={entry.id} className="border-b hover:bg-[#FAF8F3]" style={{ borderColor: C.border }}>
                      <td className="py-2 pr-4 text-xs" style={{ color: C.muted }}>{formatDate(entry.createdAt)}</td>
                      <td className="py-2 pr-4 max-w-[200px] truncate">{entry.description || entry.reference || "—"}</td>
                      <td className="py-2 pr-4">
                        <span className="text-[11px] font-medium rounded-full px-2 py-0.5 bg-zinc-100 text-zinc-600">
                          {entry.type.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className={cn("py-2 pr-4 font-semibold text-right tabular-nums", isCredit ? "text-emerald-700" : "text-red-600")}>
                        {isCredit ? "+" : ""}{formatMinorUnits(entry.amountMinorUnits, entry.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------
// 8. SALES ANALYTICS
// ---------------------------------------------------------------------------
export function SalesAnalyticsPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) {
  const [period, setPeriod] = useState<Period>("30d");
  const { data: analytics, loading, error, refetch } = useAsync(() => fetchSellerAnalytics(period), [period]);
  const { data: kpis } = useAsync(() => fetchSellerKpis());

  const chartData = analytics?.series.map((s) => ({
    date: formatDateShort(s.date),
    revenue: Number(s.revenueMinorUnits) / 100,
    orders: s.orders,
  })) ?? [];

  const currency = kpis?.finance.currency ?? "USD";

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color: C.muted }}>Finance & Growth / Sales Analytics</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Sales Analytics</h1>
        </div>
        <div className="flex gap-1 shrink-0">
          {(["7d", "30d", "90d", "12m"] as Period[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                period === p ? "text-white" : "text-zinc-500 hover:bg-zinc-100")}
              style={period === p ? { background: C.gold } : {}}>
              {p}
            </button>
          ))}
        </div>
      </div>

      {loading && <Skeleton className="h-64 rounded-2xl mb-5" />}
      {error && <ApiError message={error} onRetry={refetch} />}

      {!loading && !error && (
        <>
          <div className="mb-5 grid gap-5 xl:grid-cols-2">
            <Card>
              <SectionHeader title="Daily Revenue" />
              {chartData.every((d) => d.revenue === 0) ? (
                <EmptyState icon={TrendingUp} title="No revenue data" copy="Revenue data will appear here once orders are paid." />
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="sg-an" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={C.gold} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={C.gold} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                      <Tooltip formatter={(v: number) => [formatMinorUnits(v * 100, currency), "Revenue"]} />
                      <Area type="monotone" dataKey="revenue" stroke={C.gold} strokeWidth={2} fill="url(#sg-an)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <SectionHeader title="Daily Orders" />
              {chartData.every((d) => d.orders === 0) ? (
                <EmptyState icon={ShoppingCart} title="No order data" copy="Order data will appear here once you receive orders." />
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v: number) => [v, "Orders"]} />
                      <Bar dataKey="orders" fill={C.forest} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Top Products */}
          <Card className="mb-5">
            <SectionHeader title="Top Products by Revenue" />
            {!analytics?.topProducts.length ? (
              <EmptyState icon={Package} title="No product data" copy="Product performance data will appear here once you receive orders." />
            ) : (
              <div className="space-y-3">
                {analytics.topProducts.map((p, i) => (
                  <div key={p.productId} className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: C.border }}>
                    <span className="shrink-0 w-5 text-xs font-bold text-center" style={{ color: C.muted }}>#{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{p.name || "Unnamed product"}</p>
                      <p className="text-[11px]" style={{ color: C.muted }}>{p.orderCount} order{p.orderCount > 1 ? "s" : ""} · {p.quantity} units sold</p>
                    </div>
                    <p className="font-semibold text-sm shrink-0">{formatMinorUnits(p.revenueMinorUnits, currency)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 9. VERIFICATION
// ---------------------------------------------------------------------------
export function VerificationPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) {
  const { account, submitSellerVerification, uploadSellerVerificationDocument } = useAccount();
  const { data: profile, loading, error, refetch } = useAsync(() => fetchSellerProfile());
  const { data: documents, loading: documentsLoading, error: documentsError, refetch: refetchDocuments } = useAsync(() => fetchSellerVerificationDocuments());
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documentError, setDocumentError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!documents?.length) {
      setDocumentError("Upload at least one verification document before submitting.");
      return;
    }
    setSubmitting(true);
    setDocumentError(null);
    try {
      await submitSellerVerification();
      toast.success("Verification application submitted.");
      refetch();
    } catch (e: unknown) {
      toast.error((e as Error).message ?? "Failed to submit verification.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, docType: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > 10 * 1024 * 1024) {
      setDocumentError("This document is larger than the 10 MB upload limit.");
      return;
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setDocumentError("Choose a PDF, JPEG, PNG, or WebP document.");
      return;
    }
    setDocumentError(null);
    setUploading(true);
    try {
      await uploadSellerVerificationDocument(file, docType);
      toast.success("Document uploaded successfully.");
      refetchDocuments();
    } catch (err: unknown) {
      const message = (err as Error).message ?? "Upload failed.";
      setDocumentError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  if (error) return <ApiError message={error} onRetry={refetch} />;

  const verStatus = profile?.verificationStatus ?? "DRAFT";
  const { label: vLabel, className: vClass } = verificationLabel(verStatus);
  const canSubmit = ["DRAFT", "REJECTED"].includes(verStatus);
  const isApproved = verStatus === "APPROVED";

  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-medium" style={{ color: C.muted }}>Account & Support / Verification</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Business Verification</h1>
        <p className="mt-1 text-sm" style={{ color: C.muted }}>Verify your identity and business to unlock full selling capabilities.</p>
      </div>

      {/* Current status */}
      <Card className="mb-5">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl" style={{ background: C.goldLight, color: C.gold }}>
            <ShieldCheck className="size-6" />
          </span>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold">Verification Status</h2>
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", vClass)}>
                {vLabel}
              </span>
            </div>
            <div className="mt-3 text-sm" style={{ color: C.ink }}>
              {isApproved && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <p className="font-semibold text-emerald-800">Your business is verified!</p>
                  <p className="mt-1 text-xs text-emerald-700">You are approved to sell and receive payouts on ORIGIN.</p>
                </div>
              )}
              {verStatus === "PENDING" && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                  <p className="font-semibold text-amber-800">Application submitted</p>
                  <p className="mt-1 text-xs text-amber-700">Your verification is awaiting review. We will notify you when a decision is made.</p>
                </div>
              )}
              {verStatus === "UNDER_REVIEW" && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
                  <p className="font-semibold text-blue-800">Under review</p>
                  <p className="mt-1 text-xs text-blue-700">Our team is reviewing your documents. This typically takes 2–5 business days.</p>
                </div>
              )}
              {verStatus === "REJECTED" && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3">
                  <p className="font-semibold text-red-700">Application rejected</p>
                  <p className="mt-1 text-xs text-red-600">Please upload updated documents and resubmit your application.</p>
                </div>
              )}
              {verStatus === "DRAFT" && (
                <div className="rounded-xl bg-zinc-50 border p-3" style={{ borderColor: C.border }}>
                  <p className="font-semibold">Not submitted yet</p>
                  <p className="mt-1 text-xs" style={{ color: C.muted }}>Complete the steps below to verify your business.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {!isApproved && (
        <>
          {/* Email verification */}
          <Card className="mb-4">
            <div className="flex items-start gap-3">
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", account?.emailVerified ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600")}>
                <Mail className="size-4" />
              </span>
              <div className="flex-1">
                <p className="text-sm font-semibold">Email Verification</p>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>Your email must be verified before submitting.</p>
              </div>
              {account?.emailVerified
                ? <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">Verified</span>
                : <span className="text-xs font-semibold text-amber-700 bg-amber-50 rounded-full px-2 py-0.5">Not verified</span>
              }
            </div>
          </Card>

          {/* Document uploads */}
          <Card className="mb-4">
            <SectionHeader title="Verification Documents" sub="Upload at least one document to submit. These private identity/business files are separate from product photos." />
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { type: "ID_DOCUMENT", label: "Government ID", desc: "Passport, national ID, or driving licence" },
                { type: "BUSINESS_REGISTRATION", label: "Business Registration", desc: "Official company registration certificate" },
                { type: "TAX_IDENTIFICATION", label: "Tax ID", desc: "Tax registration number or certificate" },
                { type: "EXPORT_LICENSE", label: "Export License", desc: "If applicable for your products" },
              ].map(({ type, label, desc }) => (
                <label
                  key={type}
                  className={cn("relative flex items-start gap-3 cursor-pointer rounded-xl border p-4 hover:bg-[#FAF8F3] transition-colors", uploading && "opacity-50 pointer-events-none")}
                  style={{ borderColor: C.border }}
                >
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    className="sr-only"
                    onChange={(e) => handleUpload(e, type)}
                    disabled={uploading}
                  />
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: C.goldLight, color: C.gold }}>
                    <Upload className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs mt-0.5" style={{ color: C.muted }}>{desc}</p>
                    <p className="text-[11px] mt-1 text-blue-600">Click to upload PDF, JPG, PNG, or WebP (max 10 MB)</p>
                  </div>
                </label>
              ))}
            </div>
            <div className="mt-4 border-t pt-4" style={{ borderColor: C.border }}>
              <h3 className="text-sm font-semibold">Uploaded documents</h3>
              {documentsLoading && <p className="mt-2 text-xs" style={{ color: C.muted }}>Loading document status…</p>}
              {documentsError && <p role="alert" className="mt-2 text-xs text-red-600">Could not load document status: {documentsError}</p>}
              {!documentsLoading && !documentsError && !documents?.length && <p className="mt-2 text-xs" style={{ color: C.muted }}>No verification documents uploaded yet.</p>}
              {!!documents?.length && <ul className="mt-2 space-y-2">
                {documents.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: C.border }}>
                    <span className="min-w-0 truncate font-medium">{doc.fileName}<span className="ml-2 font-normal" style={{ color: C.muted }}>{doc.documentType.replace(/_/g, " ")}</span></span>
                    <span className="flex items-center gap-2">
                      <span className={cn("rounded-full px-2 py-0.5 font-semibold", doc.verified ? "bg-emerald-50 text-emerald-700" : doc.notes ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>{doc.verified ? "Verified" : doc.notes ? "Needs update" : "Awaiting review"}</span>
                      <time dateTime={doc.uploadedAt} style={{ color: C.muted }}>{formatDate(doc.uploadedAt)}</time>
                    </span>
                    {doc.notes && <p className="w-full text-red-600">Review note: {doc.notes}</p>}
                  </li>
                ))}
              </ul>}
              {documentError && <p role="alert" className="mt-2 text-xs text-red-600">{documentError}</p>}
            </div>
          </Card>

          {/* Submit button */}
          {canSubmit && (
            <Card>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="flex-1">
                  <p className="text-sm font-semibold">Ready to submit?</p>
                  <p className="text-xs mt-0.5" style={{ color: C.muted }}>
                    Make sure you have uploaded at least one document before submitting.
                  </p>
                </div>
                <Button
                  onClick={handleSubmit}
                  disabled={submitting || !documents?.length || !account?.emailVerified}
                  className="shrink-0 rounded-xl gap-1"
                  style={{ background: C.forest, color: "#fff" }}
                >
                  <Send className="size-4" /> {submitting ? "Submitting…" : "Submit for Verification"}
                </Button>
                {!account?.emailVerified && <p className="text-xs text-amber-700">Verify your email before submitting business verification.</p>}
                {!!documents?.length && <p className="text-xs text-emerald-700">{documents.length} document{documents.length === 1 ? "" : "s"} uploaded.</p>}
              </div>
            </Card>
          )}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 10. ACCOUNT OVERVIEW
// ---------------------------------------------------------------------------
export function AccountOverviewPage({ onNavigate }: { onNavigate: (s: string) => void }) {
  const { account, updateProfile, updateCredentials, uploadAvatar, signOut } = useAccount();
  const { data: profile, loading, error, refetch } = useAsync(() => fetchSellerProfile());
  const { data: kpis } = useAsync(() => fetchSellerKpis());

  const [pwForm, setPwForm] = useState({ currentPassword: "", password: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [displayName, setDisplayName] = useState(account?.displayName ?? "");
  const [nameSaving, setNameSaving] = useState(false);

  const handleNameSave = async () => {
    setNameSaving(true);
    try {
      await updateProfile({ displayName });
      toast.success("Display name updated.");
    } catch (e: unknown) {
      toast.error((e as Error).message ?? "Failed to update name.");
    } finally {
      setNameSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.password !== pwForm.confirm) {
      toast.error("New passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      await updateCredentials({ currentPassword: pwForm.currentPassword, password: pwForm.password });
      toast.success("Password updated.");
      setPwForm({ currentPassword: "", password: "", confirm: "" });
    } catch (err: unknown) {
      toast.error((err as Error).message ?? "Failed to change password.");
    } finally {
      setPwSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadAvatar(file);
      toast.success("Profile photo updated.");
    } catch (err: unknown) {
      toast.error((err as Error).message ?? "Upload failed.");
    }
  };

  if (!account) return null;

  const verStatus = kpis?.seller.verificationStatus ?? profile?.verificationStatus ?? "DRAFT";
  const { label: vLabel, className: vClass } = verificationLabel(verStatus);

  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-medium" style={{ color: C.muted }}>Account & Support / Account Overview</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Account Overview</h1>
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1fr_1fr]">
        {/* Profile */}
        <Card>
          <SectionHeader title="Your Profile" />
          <div className="flex items-start gap-4 mb-5">
            <label className="cursor-pointer relative group">
              <div className="size-16 rounded-full overflow-hidden bg-[#EAE2D5] flex items-center justify-center">
                {account.avatarUrl
                  ? <img src={account.avatarUrl} alt="" className="size-full object-cover" />
                  : <span className="text-xl font-bold" style={{ color: C.gold }}>{account.displayName.slice(0, 1).toUpperCase()}</span>}
              </div>
              <span className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Upload className="size-4 text-white" />
              </span>
              <input type="file" accept="image/*" className="sr-only" onChange={handleAvatarUpload} />
            </label>
            <div>
              <p className="font-semibold">{account.businessName ?? account.displayName}</p>
              <p className="text-xs" style={{ color: C.muted }}>{account.email}</p>
              <div className="mt-1.5">
                <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", vClass)}>
                  <ShieldCheck className="size-3" /> {vLabel}
                </span>
              </div>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>Display Name</label>
              <div className="flex gap-2">
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="flex-1 text-sm" />
                <Button size="sm" variant="outline" onClick={handleNameSave} disabled={nameSaving} className="shrink-0">
                  {nameSaving ? "…" : "Save"}
                </Button>
              </div>
            </div>
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: C.muted }}>Email</p>
              <p className="text-sm">{account.email}</p>
              <p className="text-[11px] mt-0.5" style={{ color: C.muted }}>
                {account.emailVerified ? "✓ Email verified" : "⚠ Email not yet verified"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: C.muted }}>Account Type</p>
              <p className="text-sm">{loading ? "…" : profile?.sellerType?.replace(/_/g, " ") ?? "Seller"}</p>
            </div>
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: C.muted }}>Member Since</p>
              <p className="text-sm">{formatDate(account.createdAt)}</p>
            </div>
          </div>
        </Card>

        {/* Stats summary */}
        <Card>
          <SectionHeader title="Account Summary" />
          {error && <ApiError message={error} onRetry={refetch} />}
          <div className="space-y-3 text-sm">
            {[
              { label: "Total Products", value: String(kpis?.products.total ?? 0) },
              { label: "Active Products", value: String(kpis?.products.active ?? 0) },
              { label: "Total Orders Received", value: String(kpis?.orders.total ?? 0) },
              { label: "Total Customers", value: String(kpis?.customers.total ?? 0) },
              { label: "Net Earnings", value: kpis ? formatMinorUnits(kpis.finance.totalEarningsMinorUnits, kpis.finance.currency) : "$0.00" },
              { label: "Business Country", value: account.country || "Not set" },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between gap-3 border-b pb-2" style={{ borderColor: C.border }}>
                <span style={{ color: C.muted }}>{label}</span>
                <span className="font-semibold">{value}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => onNavigate("Business Profile")} className="gap-1">
              <Pencil className="size-3" /> Edit Business Profile
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate("Verification")} className="gap-1">
              <ShieldCheck className="size-3" /> Verification
            </Button>
          </div>
        </Card>
      </div>

      {/* Change password */}
      <Card className="mb-5">
        <SectionHeader title="Change Password" />
        <form onSubmit={handlePasswordChange} className="max-w-md space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>Current Password</label>
            <Input type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))} required className="text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>New Password</label>
            <Input type="password" value={pwForm.password} onChange={(e) => setPwForm((f) => ({ ...f, password: e.target.value }))} required minLength={8} className="text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>Confirm New Password</label>
            <Input type="password" value={pwForm.confirm} onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))} required className="text-sm" />
          </div>
          <Button type="submit" disabled={pwSaving} className="rounded-full gap-1" style={{ background: C.ink, color: "#fff" }}>
            <Key className="size-4" /> {pwSaving ? "Updating…" : "Update Password"}
          </Button>
        </form>
      </Card>

      {/* Sign out */}
      <Card>
        <SectionHeader title="Session" />
        <p className="text-sm mb-3" style={{ color: C.muted }}>Signed in as {account.email}</p>
        <Button
          variant="outline"
          onClick={() => signOut()}
          className="gap-1 border-red-200 text-red-700 hover:bg-red-50"
        >
          <Lock className="size-4" /> Sign Out
        </Button>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------
// 11. HELP & SUPPORT
// ---------------------------------------------------------------------------
export function HelpSupportPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) {
  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-medium" style={{ color: C.muted }}>Account & Support / Help & Support</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Help & Support</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          { icon: MessageSquare, title: "Contact Support", desc: "Get help from the ORIGIN team via email or chat." },
          { icon: HelpCircle, title: "Knowledge Base", desc: "Browse articles and guides for sellers." },
          { icon: Send, title: "Seller Community", desc: "Connect with other artisans and sellers." },
          { icon: Bell, title: "Platform Updates", desc: "Stay informed about new features and policies." },
          { icon: ShieldCheck, title: "Verification Help", desc: "Questions about the verification process." },
          { icon: CircleDollarSign, title: "Payments & Payouts", desc: "Understand earnings, commissions, and payouts." },
        ].map(({ icon: Icon, title, desc }) => (
          <Card key={title} className="flex items-start gap-3 cursor-pointer hover:shadow-md transition-shadow">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: C.goldLight, color: C.gold }}>
              <Icon className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="mt-0.5 text-xs" style={{ color: C.muted }}>{desc}</p>
            </div>
            <ChevronRight className="size-4 ml-auto shrink-0 mt-0.5" style={{ color: C.muted }} />
          </Card>
        ))}
      </div>
      <Card className="mt-5">
        <SectionHeader title="Frequently Asked Questions" />
        <div className="space-y-3">
          {[
            { q: "How long does verification take?", a: "Business verification typically takes 2–5 business days after submitting complete documents." },
            { q: "When will I receive payouts?", a: "Payouts are processed after orders are delivered and cleared. Contact support for payout requests." },
            { q: "How do I add more products?", a: "Navigate to My Business → Products & Catalog and click 'Add Product'." },
            { q: "What commission does ORIGIN charge?", a: "Platform commission is deducted automatically and shown in your earnings statement. Rates are set in your seller agreement." },
          ].map(({ q, a }) => (
            <details key={q} className="rounded-xl border p-4 cursor-pointer" style={{ borderColor: C.border }}>
              <summary className="text-sm font-medium list-none flex items-center justify-between gap-2">
                {q} <ChevronRight className="size-4 shrink-0 transition-transform open:rotate-90" style={{ color: C.muted }} />
              </summary>
              <p className="mt-2 text-xs leading-5" style={{ color: C.muted }}>{a}</p>
            </details>
          ))}
        </div>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------
// 12. ACTIVITY FEED
// ---------------------------------------------------------------------------
export function ActivityPage({ onNavigate: _onNavigate }: { onNavigate: (s: string) => void }) {
  const { data, loading, error, refetch } = useAsync(() => fetchSellerActivity());

  const eventTypeIcon: Record<string, React.ElementType> = {
    ORDER: ShoppingCart,
    PRODUCT: Package,
    VERIFICATION: ShieldCheck,
  };

  const eventTypeColor: Record<string, string> = {
    ORDER: C.gold,
    PRODUCT: C.forest,
    VERIFICATION: "#3B82F6",
  };

  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-medium" style={{ color: C.muted }}>Overview / Activity</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Activity Feed</h1>
        <p className="mt-1 text-sm" style={{ color: C.muted }}>Recent events across your orders, products, and verification.</p>
      </div>

      {loading && (
        <Card>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-start gap-3">
                <Skeleton className="size-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-64" />
                </div>
                <Skeleton className="h-3 w-20 shrink-0" />
              </div>
            ))}
          </div>
        </Card>
      )}
      {error && <ApiError message={error} onRetry={refetch} />}
      {!loading && !error && (
        <Card>
          {!data?.events.length ? (
            <EmptyState
              icon={Bell}
              title="No activity yet"
              copy="Recent orders, product updates, and verification events will appear here once your account has activity."
            />
          ) : (
            <div className="space-y-4">
              {data.events.map((event) => {
                const Icon = eventTypeIcon[event.type] ?? Bell;
                const color = eventTypeColor[event.type] ?? C.gold;
                return (
                  <div key={event.id} className="flex items-start gap-3 pb-4 border-b last:border-b-0 last:pb-0" style={{ borderColor: C.border }}>
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-full"
                      style={{ background: `${color}18`, color }}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{event.title}</p>
                      <p className="text-xs mt-0.5 truncate" style={{ color: C.muted }}>{event.description}</p>
                    </div>
                    <p className="shrink-0 text-[11px]" style={{ color: C.muted }}>
                      {formatDate(event.timestamp)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// 13. GENERIC PLACEHOLDER (for sections not yet implemented)
// ---------------------------------------------------------------------------
export function ComingSoonPage({
  title, section, onNavigate: _onNavigate,
}: { title: string; section: string; onNavigate: (s: string) => void }) {
  return (
    <Card className="max-w-xl mx-auto mt-10">
      <div className="text-center py-10">
        <span className="grid size-16 mx-auto place-items-center rounded-2xl mb-4" style={{ background: C.goldLight, color: C.gold }}>
          <Settings className="size-8" />
        </span>
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
        <p className="mt-2 text-sm" style={{ color: C.muted }}>
          The <strong>{section}</strong> feature is not yet available. It will appear here once it is enabled on the platform.
        </p>
        <p className="mt-3 text-xs" style={{ color: C.muted }}>
          No demo data is shown. Only real data from the platform will appear.
        </p>
      </div>
    </Card>
  );
}
