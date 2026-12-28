/**
 * ArtisanWorkspace — full artisan dashboard for the ORIGIN platform.
 * Replaces the SellerContent stub in DashboardPages.tsx.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  AlertCircle,
  ArrowDownToLine,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Eye,
  Globe2,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Inbox,
  Info,
  Link2,
  Loader2,
  Mail,
  Megaphone,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAccount } from "@/lib/account-context";
import { apiRequest, apiUpload } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { ProfileImageUpload } from "@/components/upload/ProfileImageUpload";
import {
  computeEarnings,
  computeOrderStats,
  getConversations,
  getMessages,
  getOrders,
  getPayouts,
  getProducts,
  getProfileExt,
  getTransactions,
  getWholesaleRequests,
  markConversationRead,
  newProduct,
  PLATFORM_COMMISSION_RATE,
  recordTransaction,
  requestPayout,
  sendMessage as libSendMessage,
  updateOrderStatus,
  updateWholesaleRequest,
  type ArtisanConversation,
  type ArtisanMessage,
  type ArtisanOrder,
  type ArtisanOrderStatus,
  type ArtisanPayout,
  type ArtisanProduct,
  type ArtisanProfileExtension,
  type ArtisanTransaction,
  type ArtisanWholesaleRequest,
  type WholesaleRequestStatus,
} from "@/lib/artisan-workspace";

// ---------------------------------------------------------------------------
// Shared palette / design tokens (matches DashboardPages.tsx)
// ---------------------------------------------------------------------------
const p = {
  bg: "#FAF8F3",
  sidebar: "#252525",
  ink: "#262626",
  muted: "#77736C",
  gold: "#B89552",
  border: "#E8E2D9",
  forest: "#2C4235",
};

const fmt = (usd: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(usd);

// ---------------------------------------------------------------------------
// Primitives reused across sections
// ---------------------------------------------------------------------------
function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "rounded-2xl border bg-white p-5 shadow-[0_2px_10px_rgba(38,38,38,0.025)] sm:p-6",
        className,
      )}
      style={{ borderColor: p.border }}
    >
      {children}
    </section>
  );
}

function SectionTitle({ children, helper }: { children: React.ReactNode; helper?: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-[15px] font-semibold">{children}</h2>
      {helper && <p className="mt-1 text-xs text-[#77736C]">{helper}</p>}
    </div>
  );
}

function Empty({
  icon: Icon = Package,
  title,
  copy,
  action,
  onAction,
}: {
  icon?: React.ElementType;
  title: string;
  copy: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#E8E2D9] bg-[#FAF8F3]/60 px-5 py-9 text-center">
      <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-[#EAE2D5] text-[#B89552]">
        <Icon className="size-5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[#77736C]">{copy}</p>
      {action && onAction && (
        <Button
          onClick={onAction}
          size="sm"
          className="mt-4 rounded-full bg-[#292929] text-white hover:bg-[#202020]"
        >
          {action}
        </Button>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  highlight,
}: {
  label: string;
  value: string | number;
  note?: string;
  icon: React.ElementType;
  highlight?: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-[#77736C]">{label}</p>
          <p
            className={cn(
              "mt-2 text-2xl font-semibold tracking-tight",
              highlight && "text-[#2C4235]",
            )}
          >
            {value}
          </p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-[#EAE2D5] text-[#B89552]">
          <Icon className="size-[18px]" />
        </span>
      </div>
      {note && <p className="mt-3 text-[11px] text-[#77736C]">{note}</p>}
    </Card>
  );
}

function StatusBadge({ status, map }: { status: string; map: Record<string, string> }) {
  const label = map[status] ?? status;
  const color: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
    accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
    draft: "bg-zinc-100 text-zinc-600 border-zinc-200",
    archived: "bg-zinc-100 text-zinc-600 border-zinc-200",
    "pending-approval": "bg-amber-50 text-amber-700 border-amber-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    processing: "bg-blue-50 text-blue-700 border-blue-200",
    "ready-for-collection": "bg-purple-50 text-purple-700 border-purple-200",
    "quotation-sent": "bg-blue-50 text-blue-700 border-blue-200",
    "under-discussion": "bg-amber-50 text-amber-700 border-amber-200",
    new: "bg-sky-50 text-sky-700 border-sky-200",
    rejected: "bg-red-50 text-red-700 border-red-200",
    failed: "bg-red-50 text-red-700 border-red-200",
    "out-of-stock": "bg-orange-50 text-orange-700 border-orange-200",
    "on-hold": "bg-orange-50 text-orange-700 border-orange-200",
    cancelled: "bg-red-50 text-red-700 border-red-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        color[status] ?? "bg-zinc-100 text-zinc-600 border-zinc-200",
      )}
    >
      {label}
    </span>
  );
}


// ---------------------------------------------------------------------------
// 2. OVERVIEW
// ---------------------------------------------------------------------------
function OverviewSection({
  artisanId,
  displayName,
  businessName,
  onNavigate,
}: {
  artisanId: string;
  displayName: string;
  businessName: string;
  onNavigate: (s: string) => void;
}) {
  const products = getProducts(artisanId);
  const orders = getOrders(artisanId);
  const earnings = computeEarnings(artisanId);
  const stats = computeOrderStats(artisanId);
  const transactions = getTransactions(artisanId).slice(-5).reverse();
  const recentOrders = orders.slice(-5).reverse();
  const topProducts = [...products]
    .sort((a, b) => {
      const aOrders = orders.filter((o) => o.productId === a.id).reduce((s, o) => s + o.totalUsd, 0);
      const bOrders = orders.filter((o) => o.productId === b.id).reduce((s, o) => s + o.totalUsd, 0);
      return bOrders - aOrders;
    })
    .slice(0, 5);

  // Build 7-day sales chart from orders
  const chartData = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      const dayOrders = orders.filter((o) => {
        const od = new Date(o.orderDate);
        return (
          od.getFullYear() === d.getFullYear() &&
          od.getMonth() === d.getMonth() &&
          od.getDate() === d.getDate()
        );
      });
      return {
        day: label,
        sales: +dayOrders.reduce((s, o) => s + o.totalUsd, 0).toFixed(2),
        earnings: +dayOrders
          .reduce((s, o) => s + o.totalUsd * (1 - PLATFORM_COMMISSION_RATE), 0)
          .toFixed(2),
      };
    });
  }, [orders]);

  const orderStatusMap: Record<ArtisanOrderStatus, string> = {
    new: "New",
    pending: "Pending",
    processing: "Processing",
    "ready-for-collection": "Ready",
    completed: "Completed",
    cancelled: "Cancelled",
  };

  const txStatusMap: Record<string, string> = {
    pending: "Pending",
    processing: "Processing",
    paid: "Paid",
    failed: "Failed",
    "on-hold": "On Hold",
  };

  return (
    <>
      {/* Welcome banner */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-[#252525] px-6 py-6 text-white sm:flex-row sm:items-center sm:px-8">
        <div>
          <p className="text-xs font-medium text-white/55">Artisan Workspace</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">
            Welcome, {businessName || displayName}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
            Manage your products, track orders, and monitor your earnings from Ethiopian
            handcraft sales worldwide.
          </p>
        </div>
        <Button
          onClick={() => onNavigate("My Artisan Profile")}
          className="shrink-0 rounded-full bg-[#B89552] text-[#252525] hover:bg-[#c8a967]"
        >
          Edit artisan profile
        </Button>
      </div>

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Products"
          value={products.length}
          note={`${products.filter((pr) => pr.status === "active").length} active`}
          icon={Package}
        />
        <StatCard
          label="Total Orders"
          value={stats.total}
          note={`${stats.new + stats.pending} pending`}
          icon={ShoppingBag}
        />
        <StatCard
          label="Total Sales"
          value={fmt(earnings.totalRevenueUsd)}
          note="All time product revenue"
          icon={TrendingUp}
        />
        <StatCard
          label="Available Balance"
          value={fmt(earnings.availableBalanceUsd)}
          note="Ready to withdraw"
          icon={CircleDollarSign}
          highlight
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <StatCard label="Completed Orders" value={stats.completed} note="" icon={PackageCheck} />
        <StatCard
          label="Total Earnings"
          value={fmt(earnings.totalNetEarningsUsd)}
          note="After platform fees"
          icon={CircleDollarSign}
        />
        <StatCard
          label="Pending Balance"
          value={fmt(earnings.pendingBalanceUsd)}
          note="In progress"
          icon={Loader2}
        />
        <StatCard
          label="Paid Out"
          value={fmt(earnings.paidOutUsd)}
          note="Completed payouts"
          icon={ArrowDownToLine}
        />
      </div>

      {/* Sales chart + quick actions */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionTitle helper="Daily sales vs artisan earnings (last 7 days)">
            Sales Overview
          </SectionTitle>
          {orders.length === 0 ? (
            <Empty
              icon={BarChart3}
              title="No sales data yet"
              copy="Once orders arrive, your sales trends will appear here."
            />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B89552" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#B89552" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="earnGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2C4235" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#2C4235" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={p.border} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(v: number, n: string) => [fmt(v), n === "sales" ? "Revenue" : "Earnings"]} />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#B89552"
                    strokeWidth={2}
                    fill="url(#salesGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="earnings"
                    stroke="#2C4235"
                    strokeWidth={2}
                    fill="url(#earnGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle helper="Navigate your workspace">Quick Actions</SectionTitle>
          <div className="grid gap-2.5">
            {[
              { title: "Add a product", detail: "Build your catalogue", icon: Plus, nav: "Products" },
              { title: "View orders", detail: "Manage buyer purchases", icon: ShoppingBag, nav: "Orders" },
              { title: "Wholesale requests", detail: "Review bulk inquiries", icon: Briefcase, nav: "Wholesale Requests" },
              { title: "Earnings & Payments", detail: "Track income & payouts", icon: CircleDollarSign, nav: "Earnings & Payments" },
              { title: "Edit profile", detail: "Update your artisan story", icon: User, nav: "My Artisan Profile" },
            ].map(({ title, detail, icon: Icon, nav }) => (
              <button
                key={nav}
                onClick={() => onNavigate(nav)}
                className="flex items-center gap-3 rounded-xl border border-[#E8E2D9] p-3 text-left transition-colors hover:bg-[#FAF8F3]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#EAE2D5] text-[#B89552]">
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="mt-0.5 block text-[11px] text-[#77736C]">{detail}</span>
                </span>
                <ChevronRight className="ml-auto size-4 text-[#77736C]" />
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Orders */}
      <div className="mt-5">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <SectionTitle helper="Latest buyer purchases">Recent Orders</SectionTitle>
            <button
              onClick={() => onNavigate("Orders")}
              className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
            >
              View all
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <Empty
              icon={ShoppingBag}
              title="No orders yet"
              copy="New buyer purchases will appear here."
              action="Add a product"
              onAction={() => onNavigate("Products")}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8E2D9]">
                    {["Order ID", "Product", "Customer", "Qty", "Amount", "Date", "Status"].map((h) => (
                      <th key={h} className="pb-2 pr-4 text-left text-xs font-medium text-[#77736C]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((o) => (
                    <tr key={o.id} className="border-b border-[#F3F0E9]">
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#77736C]">#{o.id.slice(0, 8)}</td>
                      <td className="py-2.5 pr-4 font-medium">{o.productName}</td>
                      <td className="py-2.5 pr-4 text-[#77736C]">{o.customerName}</td>
                      <td className="py-2.5 pr-4">{o.quantity}</td>
                      <td className="py-2.5 pr-4 font-semibold">{fmt(o.totalUsd)}</td>
                      <td className="py-2.5 pr-4 text-xs text-[#77736C]">
                        {new Date(o.orderDate).toLocaleDateString()}
                      </td>
                      <td className="py-2.5">
                        <StatusBadge status={o.status} map={orderStatusMap} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Recent Transactions + Top Products */}
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <SectionTitle helper="Latest financial records">Recent Transactions</SectionTitle>
            <button
              onClick={() => onNavigate("Earnings & Payments")}
              className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
            >
              View all
            </button>
          </div>
          {transactions.length === 0 ? (
            <Empty icon={CircleDollarSign} title="No transactions yet" copy="Transactions appear when orders are placed." />
          ) : (
            <div className="space-y-3">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border border-[#E8E2D9] p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{tx.productName}</p>
                    <p className="text-xs text-[#77736C]">
                      Revenue {fmt(tx.productRevenueUsd)} · Fee {fmt(tx.platformCommissionUsd)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-[#2C4235]">{fmt(tx.netEarningsUsd)}</p>
                    <StatusBadge status={tx.paymentStatus} map={{ pending: "Pending", paid: "Paid", processing: "Processing", failed: "Failed", "on-hold": "On Hold" }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle helper="Ranked by order value">Product Performance</SectionTitle>
          {topProducts.length === 0 ? (
            <Empty icon={BarChart3} title="No data yet" copy="Your best-selling products appear here." action="Add products" onAction={() => onNavigate("Products")} />
          ) : (
            <div className="space-y-3">
              {topProducts.map((pr) => {
                const rev = orders.filter((o) => o.productId === pr.id).reduce((s, o) => s + o.totalUsd, 0);
                return (
                  <div key={pr.id} className="flex items-center gap-3 rounded-lg border border-[#E8E2D9] p-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#EAE2D5] text-[#B89552]">
                      <Package className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{pr.name || "Untitled product"}</p>
                      <p className="text-xs text-[#77736C]">{pr.category}</p>
                    </div>
                    <p className="text-sm font-semibold">{fmt(rev)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}


// ---------------------------------------------------------------------------
// 3. MY ARTISAN PROFILE
// ---------------------------------------------------------------------------
function ArtisanProfileSection({ artisanId, displayName, country }: { artisanId: string; displayName: string; country: string }) {
  const { updateProfile, account } = useAccount();
  const [ext, setExt] = useState(() => ({ ...getProfileExt(artisanId), ...(account?.artisanDetails ?? {}) } as ArtisanProfileExtension));
  const [saved, setSaved] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const pct = ext.profileCompletionPct ?? 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { workshopPhotos: _photos, ...persistedDetails } = ext;
      await updateProfile({ artisanDetails: persistedDetails, ...(ext.workshopName != null ? { businessName: ext.workshopName } : {}) });
      setSaved(true); toast.success("Artisan profile saved to your account.");
      setTimeout(() => setSaved(false), 3000);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Artisan profile could not be saved."); }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    toast.info("Workshop gallery uploads are not available yet. Profile details are saved in your account.");
    e.target.value = "";
    return;
  };

  if (previewMode) {
    return (
      <div className="max-w-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Profile Preview</h2>
          <Button size="sm" variant="outline" onClick={() => setPreviewMode(false)}>
            Back to edit
          </Button>
        </div>
        <Card>
          <div className="flex items-start gap-4">
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#EAE2D5] text-2xl font-bold text-[#B89552]">
              {account?.avatarUrl ? <img src={account.avatarUrl} alt="Profile picture" className="size-full object-cover" /> : displayName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-xl font-semibold">{ext.workshopName || displayName}</h3>
                {ext.verificationStatus === "verified" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="size-3" /> Verified Artisan
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-[#77736C]">
                {[ext.city, ext.region, country].filter(Boolean).join(", ")}
              </p>
              {ext.craftSpecializations && ext.craftSpecializations.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ext.craftSpecializations.map((s) => (
                    <span key={s} className="rounded-full bg-[#EAE2D5] px-2.5 py-0.5 text-xs font-medium text-[#77736C]">
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          {ext.biography && (
            <div className="mt-5 border-t border-[#E8E2D9] pt-4">
              <p className="text-sm leading-6 text-[#262626]">{ext.biography}</p>
            </div>
          )}
          {ext.storyHowStarted && (
            <div className="mt-4 border-t border-[#E8E2D9] pt-4">
              <h4 className="mb-1 text-sm font-semibold">Our Story</h4>
              <p className="text-sm leading-6 text-[#77736C]">{ext.storyHowStarted}</p>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-5">
      {/* Completion + verification */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium">Profile completion</span>
          <span className="text-sm font-semibold text-[#2C4235]">{pct}%</span>
        </div>
        <Progress value={pct} className="h-2" />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <StatusBadge
            status={ext.verificationStatus ?? "unverified"}
            map={{ unverified: "Not Verified", pending: "Pending Review", verified: "Verified Artisan", rejected: "Verification Rejected" }}
          />
          <button
            onClick={() => setPreviewMode(true)}
            className="flex items-center gap-1 text-xs font-medium text-[#77736C] hover:text-[#262626]"
          >
            <Eye className="size-3.5" /> Preview public profile
          </button>
        </div>
      </Card>

      <form onSubmit={handleSave} className="space-y-5">
        <Card>
          <SectionTitle helper="Shown across your seller account and artisan profile">Profile picture</SectionTitle>
          <ProfileImageUpload src={account?.avatarUrl} name={displayName} size="lg" />
        </Card>
        <Card>
          <SectionTitle helper="Basic information shown to buyers">Personal & Workshop Details</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-medium">
              Full name
              <Input value={displayName} disabled className="mt-1 font-normal" />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Workshop / business name
              <Input
                value={ext.workshopName ?? ""}
                onChange={(e) => setExt({ ...ext, workshopName: e.target.value })}
                className="mt-1 font-normal"
                placeholder="e.g. Selam Crafts Workshop"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Region
              <Input
                value={ext.region ?? ""}
                onChange={(e) => setExt({ ...ext, region: e.target.value })}
                className="mt-1 font-normal"
                placeholder="e.g. Oromia"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              City
              <Input
                value={ext.city ?? ""}
                onChange={(e) => setExt({ ...ext, city: e.target.value })}
                className="mt-1 font-normal"
                placeholder="e.g. Addis Ababa"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Years of experience
              <Input
                type="number"
                min={0}
                value={ext.yearsExperience ?? ""}
                onChange={(e) => setExt({ ...ext, yearsExperience: Number(e.target.value) })}
                className="mt-1 font-normal"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Contact email
              <Input
                type="email"
                value={ext.contactEmail ?? ""}
                onChange={(e) => setExt({ ...ext, contactEmail: e.target.value })}
                className="mt-1 font-normal"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Contact phone
              <Input
                value={ext.contactPhone ?? ""}
                onChange={(e) => setExt({ ...ext, contactPhone: e.target.value })}
                className="mt-1 font-normal"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Craft specializations (comma-separated)
              <Input
                value={(ext.craftSpecializations ?? []).join(", ")}
                onChange={(e) =>
                  setExt({
                    ...ext,
                    craftSpecializations: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 font-normal"
                placeholder="e.g. Weaving, Pottery, Leatherwork"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Languages spoken (comma-separated)
              <Input
                value={(ext.languagesSpoken ?? []).join(", ")}
                onChange={(e) =>
                  setExt({
                    ...ext,
                    languagesSpoken: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 font-normal"
                placeholder="e.g. Amharic, English, Oromo"
              />
            </label>
          </div>
          <label className="mt-4 block space-y-1 text-sm font-medium">
            Biography
            <textarea
              value={ext.biography ?? ""}
              onChange={(e) => setExt({ ...ext, biography: e.target.value })}
              rows={4}
              className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
              placeholder="Share your craft background and expertise..."
            />
          </label>
          <label className="mt-4 block space-y-1 text-sm font-medium">
            Workshop description
            <textarea
              value={ext.workshopInfo ?? ""}
              onChange={(e) => setExt({ ...ext, workshopInfo: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
              placeholder="Describe your workspace and facilities..."
            />
          </label>
        </Card>

        <Card>
          <SectionTitle helper="Tell buyers the history behind your craft">Our Story</SectionTitle>
          {[
            { key: "storyHowStarted" as const, label: "How you started", placeholder: "When and why did you begin this craft?" },
            { key: "storyCulturalBackground" as const, label: "Cultural background & traditions", placeholder: "What Ethiopian traditions inform your work?" },
            { key: "storyMaterials" as const, label: "Materials you use", placeholder: "Natural fibres, local leather, clay from...?" },
            { key: "storyInspiration" as const, label: "Inspiration", placeholder: "What inspires your designs and patterns?" },
            { key: "storyProcess" as const, label: "Manufacturing process", placeholder: "Walk buyers through how you make your products..." },
            { key: "storyCulturalSignificance" as const, label: "Cultural significance", placeholder: "What do your products mean in Ethiopian culture?" },
          ].map(({ key, label, placeholder }) => (
            <label key={key} className="mb-4 block space-y-1 text-sm font-medium">
              {label}
              <textarea
                value={(ext[key] as string) ?? ""}
                onChange={(e) => setExt({ ...ext, [key]: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
                placeholder={placeholder}
              />
            </label>
          ))}
        </Card>

        <Card>
          <SectionTitle helper="Workshop photographs">Photos & Media</SectionTitle>
          <div className="flex flex-wrap gap-3">
            {(ext.workshopPhotos ?? []).map((url, i) => (
              <div key={i} className="relative size-24 overflow-hidden rounded-xl border border-[#E8E2D9]">
                <img src={url} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setExt({
                      ...ext,
                      workshopPhotos: (ext.workshopPhotos ?? []).filter((_, j) => j !== i),
                    })
                  }
                  className="absolute right-1 top-1 rounded-full bg-white/90 p-0.5 text-red-600"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex size-24 items-center justify-center rounded-xl border-2 border-dashed border-[#E8E2D9] text-[#B89552] hover:border-[#B89552]/60"
            >
              <Upload className="size-5" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
          </div>
          <p className="mt-2 text-xs text-[#77736C]">Upload workshop photos to show on your public profile.</p>
        </Card>

        <Card>
          <SectionTitle helper="Optional links">Social Media & Website</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { key: "instagramUrl" as const, label: "Instagram URL" },
              { key: "facebookUrl" as const, label: "Facebook URL" },
              { key: "websiteUrl" as const, label: "Website URL" },
            ].map(({ key, label }) => (
              <label key={key} className="block space-y-1 text-sm font-medium">
                {label}
                <Input
                  value={(ext[key] as string) ?? ""}
                  onChange={(e) => setExt({ ...ext, [key]: e.target.value })}
                  className="mt-1 font-normal"
                  placeholder="https://..."
                />
              </label>
            ))}
          </div>
        </Card>

        <div className="flex items-center gap-3">
          <Button className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">
            Save artisan profile
          </Button>
          {saved && <span className="text-xs text-[#77736C]">Saved successfully</span>}
        </div>
      </form>
    </div>
  );
}


// ---------------------------------------------------------------------------
// 4. PRODUCTS
// ---------------------------------------------------------------------------
const PRODUCT_STATUS_MAP: Record<string, string> = {
  draft: "Draft",
  "pending-approval": "Pending Approval",
  active: "Active",
  rejected: "Rejected",
  "out-of-stock": "Out of Stock",
  archived: "Archived",
};

type PersistedProduct = { id: string; name: string; description: string; countryOfOrigin: string; priceCurrency: string; wholesalePriceMinorUnits: string | number | bigint; productionLeadDays: number; status: string; rejectionReason?: string | null; createdAt: string; updatedAt: string; artisanStory?: Record<string, unknown> | null; inventory?: { quantityOnHand: number } | null; images?: Array<{ url: string }>; category?: { name: string } | null; weightGrams?: number | null };

function mapPersistedProduct(product: PersistedProduct, artisanId: string): ArtisanProduct {
  const story = product.artisanStory ?? {};
  const status: Record<string, ArtisanProduct["status"]> = { DRAFT: "draft", PENDING_APPROVAL: "pending-approval", ACTIVE: "active", REJECTED: "rejected", ARCHIVED: "archived" };
  const storyString = (key: string) => typeof story[key] === "string" ? story[key] as string : "";
  return {
    id: product.id, artisanId, name: product.name, description: product.description,
    category: product.category?.name ?? (storyString("category") || "handicrafts"), images: (product.images ?? []).map((image) => image.url),
    priceUsd: Number(product.wholesalePriceMinorUnits) / 100, currency: product.priceCurrency === "ETB" ? "ETB" : "USD",
    stock: product.inventory?.quantityOnHand ?? 0, ...(product.weightGrams != null ? { weightKg: product.weightGrams / 1000 } : {}),
    materials: storyString("materials"), productionTimeDays: product.productionLeadDays,
    origin: product.countryOfOrigin, condition: "handmade", shippingInfo: storyString("shippingInfo"),
    madeBy: storyString("madeBy"), madeWhere: storyString("madeWhere"), howMade: storyString("howMade"),
    techniques: storyString("techniques"), culturalMeaning: storyString("culturalMeaning"),
    status: status[product.status] ?? "draft", ...(product.rejectionReason ? { rejectionReason: product.rejectionReason } : {}),
    createdAt: product.createdAt, updatedAt: product.updatedAt, views: 0, clicks: 0, wishlistCount: 0,
  };
}

function ProductsSection({ artisanId, displayName }: { artisanId: string; displayName: string }) {
  const [products, setProducts] = useState<ArtisanProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<ArtisanProduct | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const imgRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await apiRequest<{ items: PersistedProduct[] }>("/products/mine?page=1&limit=100");
      setProducts(result.items.map((item) => mapPersistedProduct(item, artisanId)));
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load products."); }
    finally { setLoading(false); }
  }, [artisanId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const startNew = () => {
    const p = newProduct(artisanId);
    p.madeBy = displayName;
    setEditing(p);
  };

  const persistProduct = async (item: ArtisanProduct) => {
    const body = {
      name: item.name, description: item.description, wholesalePrice: item.priceUsd.toFixed(2),
      priceCurrency: item.currency, moq: 1, initialStock: item.stock,
      productionLeadDays: item.productionTimeDays, countryOfOrigin: item.origin,
      ...(item.weightKg !== undefined ? { weightGrams: Math.round(item.weightKg * 1000) } : {}),
      artisanStory: { category: item.category, materials: item.materials, shippingInfo: item.shippingInfo, madeBy: item.madeBy, madeWhere: item.madeWhere, howMade: item.howMade, techniques: item.techniques, culturalMeaning: item.culturalMeaning },
    };
    if (products.some((product) => product.id === item.id)) {
      await apiRequest(`/products/${encodeURIComponent(item.id)}`, { method: "PATCH", body: JSON.stringify(body) });
      return item.id;
    }
    return (await apiRequest<{ id: string }>("/products", { method: "POST", body: JSON.stringify(body) })).id;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await persistProduct(editing);
      await refresh(); setEditing(null); toast.success("Product saved to your account.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Product could not be saved."); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string) => {
    if (!confirm("Archive this product?")) return;
    void apiRequest(`/products/${encodeURIComponent(id)}`, { method: "DELETE" }).then(refresh).catch((error) => toast.error(error instanceof Error ? error.message : "Product could not be archived."));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    if (!products.some((product) => product.id === editing.id)) {
      toast.error("Save the product first, then upload its images.");
      e.target.value = "";
      return;
    }
    try {
      const data = new FormData(); data.append("image", file);
      const image = await apiUpload<{ url: string }>(`/products/${encodeURIComponent(editing.id)}/images`, data);
      setEditing((current) => current ? { ...current, images: [...current.images, image.url] } : current);
      await refresh();
      toast.success("Product image uploaded.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Image upload failed."); }
    finally { e.target.value = ""; }
  };

  const filtered = products.filter((pr) => {
    const matchSearch = !search || `${pr.name} ${pr.category}`.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || pr.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (editing) {
    return (
      <div className="max-w-3xl">
        <div className="mb-5 flex items-center gap-3">
          <button onClick={() => setEditing(null)} className="text-sm text-[#77736C] hover:text-[#262626]">
            ← Back to products
          </button>
        </div>
        <form onSubmit={handleSave} className="space-y-5">
          <Card>
            <SectionTitle helper="Basic product information">Product Details</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="col-span-2 block space-y-1 text-sm font-medium">
                Product name *
                <Input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 font-normal"
                  placeholder="e.g. Handwoven Mesob Basket"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Category
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-white px-3 text-sm font-normal"
                >
                  {["handicrafts", "fine-art", "textiles", "leather", "coffee"].map((c) => (
                    <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1).replace(/-/g, " ")}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Status
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as ArtisanProduct["status"] })}
                  className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-white px-3 text-sm font-normal"
                >
                  {Object.entries(PRODUCT_STATUS_MAP).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Price (USD) *
                <Input
                  required
                  type="number"
                  min={0}
                  step={0.01}
                  value={editing.priceUsd || ""}
                  onChange={(e) => setEditing({ ...editing, priceUsd: parseFloat(e.target.value) || 0 })}
                  className="mt-1 font-normal"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Stock quantity
                <Input
                  type="number"
                  min={0}
                  value={editing.stock}
                  onChange={(e) => setEditing({ ...editing, stock: parseInt(e.target.value) || 0 })}
                  className="mt-1 font-normal"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Production time (days)
                <Input
                  type="number"
                  min={1}
                  value={editing.productionTimeDays}
                  onChange={(e) => setEditing({ ...editing, productionTimeDays: parseInt(e.target.value) || 7 })}
                  className="mt-1 font-normal"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Weight (kg)
                <Input
                  type="number"
                  min={0}
                  step={0.001}
                  value={editing.weightKg ?? ""}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (isNaN(val)) {
                      const { weightKg: _w, ...rest } = editing;
                      setEditing(rest as ArtisanProduct);
                    } else {
                      setEditing({ ...editing, weightKg: val });
                    }
                  }}
                  className="mt-1 font-normal"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Materials
                <Input
                  value={editing.materials}
                  onChange={(e) => setEditing({ ...editing, materials: e.target.value })}
                  className="mt-1 font-normal"
                  placeholder="e.g. Natural cotton, plant dyes"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Origin location
                <Input
                  value={editing.origin}
                  onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                  className="mt-1 font-normal"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Condition
                <select
                  value={editing.condition}
                  onChange={(e) => setEditing({ ...editing, condition: e.target.value as ArtisanProduct["condition"] })}
                  className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-white px-3 text-sm font-normal"
                >
                  <option value="handmade">Handmade</option>
                  <option value="new">New</option>
                  <option value="vintage">Vintage</option>
                </select>
              </label>
            </div>
            <label className="mt-4 block space-y-1 text-sm font-medium">
              Description
              <textarea
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                rows={4}
                className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
                placeholder="Detailed product description..."
              />
            </label>
            <label className="mt-4 block space-y-1 text-sm font-medium">
              Shipping information
              <Input
                value={editing.shippingInfo}
                onChange={(e) => setEditing({ ...editing, shippingInfo: e.target.value })}
                className="mt-1 font-normal"
                placeholder="e.g. Ships in 5–7 business days"
              />
            </label>
          </Card>

          <Card>
            <SectionTitle helper="Upload images of your product">Product Photos</SectionTitle>
            <div className="flex flex-wrap gap-3">
              {editing.images.map((url, i) => (
                <div key={i} className="relative size-24 overflow-hidden rounded-xl border border-[#E8E2D9]">
                  <img src={url} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => toast.info("To remove an image, contact marketplace support. Product image removal is not enabled in this workspace yet.")}
                    className="absolute right-1 top-1 rounded-full bg-white/90 p-0.5 text-red-600"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => imgRef.current?.click()}
                className="flex size-24 items-center justify-center rounded-xl border-2 border-dashed border-[#E8E2D9] text-[#B89552] hover:border-[#B89552]/60"
              >
                <ImageIcon className="size-5" />
              </button>
              <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </div>
          </Card>

          <Card>
            <SectionTitle helper="Tell the story behind this handmade product">Product Story</SectionTitle>
            {[
              { key: "madeBy" as const, label: "Made by", placeholder: "Who crafted this product?" },
              { key: "madeWhere" as const, label: "Made where", placeholder: "Location and workshop" },
              { key: "howMade" as const, label: "How it was made", placeholder: "The making process..." },
              { key: "techniques" as const, label: "Traditional techniques used", placeholder: "e.g. Dorze back-strap loom weaving" },
              { key: "culturalMeaning" as const, label: "Cultural significance", placeholder: "What does this product mean culturally?" },
            ].map(({ key, label, placeholder }) => (
              <label key={key} className="mb-4 block space-y-1 text-sm font-medium">
                {label}
                <textarea
                  value={(editing[key] as string) ?? ""}
                  onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}
                  rows={2}
                  className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
                  placeholder={placeholder}
                />
              </label>
            ))}
          </Card>

          <div className="flex gap-3">
            <Button className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">
              {saving ? "Saving…" : "Save product"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                if (!editing) return;
                setSaving(true);
                try {
                  const productId = await persistProduct(editing);
                  await apiRequest(`/products/${encodeURIComponent(productId)}/publish`, { method: "POST" });
                  await refresh(); setEditing(null); toast.success("Product submitted for approval.");
                } catch (error) { toast.error(error instanceof Error ? error.message : "Product could not be submitted."); }
                finally { setSaving(false); }
              }}
              className="rounded-full"
            >
              Submit for approval
            </Button>
            <Button type="button" variant="outline" onClick={() => setEditing(null)} className="rounded-full">
              Cancel
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">Products</h2>
        <Button onClick={startNew} className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">
          <Plus className="size-4" /> Add product
        </Button>
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#77736C]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-md border border-[#E8E2D9] bg-white px-3 text-sm"
        >
          <option value="all">All statuses</option>
          {Object.entries(PRODUCT_STATUS_MAP).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {loading ? <p className="py-8 text-center text-sm text-[#77736C]">Loading products…</p> : filtered.length === 0 ? (
        <Empty
          icon={Package}
          title="No products yet"
          copy="Add your first handmade product to start selling on ORIGIN."
          action="Add product"
          onAction={startNew}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((pr) => (
            <Card key={pr.id} className="relative p-4">
              {pr.images[0] ? (
                <img src={pr.images[0]} alt={pr.name} className="mb-3 h-36 w-full rounded-xl object-cover" />
              ) : (
                <div className="mb-3 flex h-36 items-center justify-center rounded-xl bg-[#EAE2D5]">
                  <ImageIcon className="size-8 text-[#B89552]" />
                </div>
              )}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{pr.name || "Untitled product"}</p>
                  <p className="mt-0.5 text-xs text-[#77736C]">
                    {pr.category} · {fmt(pr.priceUsd)}
                  </p>
                </div>
                <StatusBadge status={pr.status} map={PRODUCT_STATUS_MAP} />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#77736C]">
                <span>Stock: {pr.stock}</span>
                <span>{pr.views} views</span>
              </div>
              {pr.stock === 0 && pr.status === "active" && (
                <div className="mt-2 flex items-center gap-1 text-xs text-orange-600">
                  <AlertCircle className="size-3" /> Out of stock
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(pr)} className="flex-1 rounded-full">
                  <Pencil className="size-3" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDelete(pr.id)}
                  className="rounded-full text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// 5. ORDERS
// ---------------------------------------------------------------------------
const ORDER_STATUS_MAP: Record<ArtisanOrderStatus, string> = {
  new: "New",
  pending: "Pending",
  processing: "Processing",
  "ready-for-collection": "Ready for Collection",
  completed: "Completed",
  cancelled: "Cancelled",
};

function OrdersSection({ artisanId }: { artisanId: string }) {
  const [orders, setOrders] = useState<ArtisanOrder[]>(() => getOrders(artisanId));
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [selected, setSelected] = useState<ArtisanOrder | null>(null);
  const [notes, setNotes] = useState("");

  const refresh = () => setOrders(getOrders(artisanId));

  const handleStatusUpdate = (orderId: string, status: ArtisanOrderStatus, extra?: Partial<ArtisanOrder>) => {
    updateOrderStatus(artisanId, orderId, status, extra);
    refresh();
    if (selected?.id === orderId) setSelected((prev) => (prev ? { ...prev, status, ...extra } : null));
    toast.success(`Order ${ORDER_STATUS_MAP[status].toLowerCase()}.`);
    // Record a transaction when order moves to completed
    if (status === "completed") {
      const o = orders.find((ord) => ord.id === orderId);
      if (o) {
        recordTransaction(artisanId, { id: o.id, productName: o.productName, totalUsd: o.totalUsd });
      }
    }
  };

  const filtered = orders.filter((o) => filterStatus === "all" || o.status === filterStatus);

  if (selected) {
    return (
      <div className="max-w-2xl">
        <button onClick={() => setSelected(null)} className="mb-5 text-sm text-[#77736C] hover:text-[#262626]">
          ← Back to orders
        </button>
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-[#77736C]">Order #{selected.id.slice(0, 8)}</p>
              <h2 className="mt-1 text-lg font-semibold">{selected.productName}</h2>
            </div>
            <StatusBadge status={selected.status} map={ORDER_STATUS_MAP} />
          </div>
          <dl className="mt-5 grid gap-2 text-sm">
            {[
              ["Customer", selected.customerName],
              ["Country", selected.customerCountry],
              ["Quantity", selected.quantity],
              ["Unit price", fmt(selected.unitPriceUsd)],
              ["Order total", fmt(selected.totalUsd)],
              ["Shipping to", selected.shippingDestination],
              ["Ordered", new Date(selected.orderDate).toLocaleString()],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between border-b border-[#F3F0E9] pb-2">
                <dt className="text-[#77736C]">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5">
            <label className="block space-y-1 text-sm font-medium">
              Production notes
              <textarea
                value={notes || selected.productionNotes || ""}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
                placeholder="Notes about production or preparation..."
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {selected.status === "new" && (
              <>
                <Button
                  size="sm"
                  onClick={() => handleStatusUpdate(selected.id, "processing", { ...(notes ? { productionNotes: notes } : {}) })}
                  className="rounded-full bg-[#2C4235] text-white hover:bg-[#2C4235]/90"
                >
                  Accept & start production
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleStatusUpdate(selected.id, "cancelled")}
                  className="rounded-full text-red-600"
                >
                  Reject order
                </Button>
              </>
            )}
            {selected.status === "processing" && (
              <Button
                size="sm"
                onClick={() =>
                  handleStatusUpdate(selected.id, "ready-for-collection", {
                    readyAt: new Date().toISOString(),
                    ...(notes ? { productionNotes: notes } : {}),
                  })
                }
                className="rounded-full bg-[#2C4235] text-white hover:bg-[#2C4235]/90"
              >
                Mark ready for collection
              </Button>
            )}
            {(selected.status === "pending" || selected.status === "ready-for-collection") && (
              <p className="text-xs text-[#77736C]">
                ETTE coordinates warehouse collection and international shipping from here.
              </p>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Orders</h2>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="h-10 rounded-md border border-[#E8E2D9] bg-white px-3 text-sm"
        >
          <option value="all">All Orders</option>
          {Object.entries(ORDER_STATUS_MAP).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <Empty icon={ShoppingBag} title="No orders yet" copy="Buyer purchases will appear here once your products go live." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[#E8E2D9]">
              <tr>
                {["Order ID", "Product", "Customer", "Qty", "Total", "Date", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-[#77736C]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-b border-[#F3F0E9] last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-[#77736C]">#{o.id.slice(0, 8)}</td>
                  <td className="max-w-[140px] truncate px-4 py-3 font-medium">{o.productName}</td>
                  <td className="px-4 py-3 text-[#77736C]">{o.customerName}</td>
                  <td className="px-4 py-3">{o.quantity}</td>
                  <td className="px-4 py-3 font-semibold">{fmt(o.totalUsd)}</td>
                  <td className="px-4 py-3 text-xs text-[#77736C]">
                    {new Date(o.orderDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.status} map={ORDER_STATUS_MAP} />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => { setSelected(o); setNotes(""); }}
                      className="text-xs font-medium text-[#B89552] hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// 6. WHOLESALE REQUESTS
// ---------------------------------------------------------------------------
const WHOLESALE_STATUS_MAP: Record<WholesaleRequestStatus, string> = {
  new: "New",
  "under-discussion": "Under Discussion",
  "quotation-sent": "Quotation Sent",
  accepted: "Accepted",
  rejected: "Rejected",
  completed: "Completed",
};

function WholesaleSection({ artisanId }: { artisanId: string }) {
  const [requests, setRequests] = useState<ArtisanWholesaleRequest[]>(() => getWholesaleRequests(artisanId));
  const [selected, setSelected] = useState<ArtisanWholesaleRequest | null>(null);
  const [form, setForm] = useState({ quotation: "", proposedQty: "", productionDays: "", notes: "" });

  const refresh = () => {
    const updated = getWholesaleRequests(artisanId);
    setRequests(updated);
    if (selected) setSelected(updated.find((r) => r.id === selected.id) ?? null);
  };

  const handleUpdate = (status: WholesaleRequestStatus, extra?: Partial<ArtisanWholesaleRequest>) => {
    if (!selected) return;
    updateWholesaleRequest(artisanId, selected.id, { status, ...extra });
    refresh();
    toast.success(`Request marked as ${WHOLESALE_STATUS_MAP[status]}.`);
  };

  if (selected) {
    return (
      <div className="max-w-2xl">
        <button onClick={() => setSelected(null)} className="mb-5 text-sm text-[#77736C] hover:text-[#262626]">
          ← Back to requests
        </button>
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-[#77736C]">Request #{selected.id.slice(0, 8)}</p>
              <h2 className="mt-1 text-lg font-semibold">{selected.buyerCompany}</h2>
              <p className="text-sm text-[#77736C]">{selected.buyerContact}</p>
            </div>
            <StatusBadge status={selected.status} map={WHOLESALE_STATUS_MAP} />
          </div>
          <dl className="mt-5 grid gap-2 text-sm">
            {[
              ["Product", selected.productName],
              ["Requested qty", selected.requestedQty],
              ["Target price", fmt(selected.targetPriceUsd) + " / unit"],
              ["Destination", selected.destinationCountry],
              ["Requested delivery", selected.requestedDeliveryDate],
              ["Received", new Date(selected.createdAt).toLocaleDateString()],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between border-b border-[#F3F0E9] pb-2">
                <dt className="text-[#77736C]">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 rounded-xl bg-[#FAF8F3] p-3">
            <p className="text-xs font-medium text-[#77736C]">Buyer message</p>
            <p className="mt-1 text-sm">{selected.message}</p>
          </div>

          {/* Quotation form */}
          <div className="mt-5 space-y-3">
            <p className="text-sm font-semibold">Your response</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1 text-xs font-medium">
                Your price (USD/unit)
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.quotation}
                  onChange={(e) => setForm({ ...form, quotation: e.target.value })}
                  className="mt-1 font-normal text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                Proposed qty
                <Input
                  type="number"
                  min={1}
                  value={form.proposedQty}
                  onChange={(e) => setForm({ ...form, proposedQty: e.target.value })}
                  className="mt-1 font-normal text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                Production time (days)
                <Input
                  type="number"
                  min={1}
                  value={form.productionDays}
                  onChange={(e) => setForm({ ...form, productionDays: e.target.value })}
                  className="mt-1 font-normal text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-medium">
              Notes / message to buyer
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
                placeholder="Any additional details for the buyer..."
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() =>
                handleUpdate("quotation-sent", {
                  ...(form.quotation ? { quotationUsd: parseFloat(form.quotation) } : {}),
                  ...(form.proposedQty ? { proposedQty: parseInt(form.proposedQty) } : {}),
                  ...(form.productionDays ? { productionEstimateDays: parseInt(form.productionDays) } : {}),
                  ...(form.notes ? { artisanNotes: form.notes } : {}),
                })
              }
              className="rounded-full bg-[#2C4235] text-white hover:bg-[#2C4235]/90"
            >
              Send quotation
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleUpdate("accepted")}
              className="rounded-full"
            >
              Accept request
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleUpdate("rejected")}
              className="rounded-full text-red-600"
            >
              Reject
            </Button>
          </div>
          <p className="mt-3 text-xs text-[#77736C]">
            Accepting this request does not automatically create a confirmed order. ETTE will coordinate the fulfillment process.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-5 text-lg font-semibold">Wholesale Requests</h2>
      {requests.length === 0 ? (
        <Empty
          icon={Briefcase}
          title="No wholesale requests yet"
          copy="International retailers will send bulk purchase inquiries here."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div
              key={r.id}
              className="flex items-start justify-between gap-4 rounded-2xl border border-[#E8E2D9] bg-white p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">{r.buyerCompany}</p>
                  <StatusBadge status={r.status} map={WHOLESALE_STATUS_MAP} />
                </div>
                <p className="mt-0.5 text-xs text-[#77736C]">
                  {r.productName} · {r.requestedQty} units · {r.destinationCountry}
                </p>
                <p className="mt-1 text-xs text-[#77736C]">
                  Target: {fmt(r.targetPriceUsd)}/unit · Delivery by {r.requestedDeliveryDate}
                </p>
              </div>
              <button
                onClick={() => setSelected(r)}
                className="shrink-0 text-xs font-medium text-[#B89552] hover:underline"
              >
                Review
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// 7. MESSAGES
// ---------------------------------------------------------------------------
function MessagesSection({ artisanId, displayName }: { artisanId: string; displayName: string }) {
  const [conversations, setConversations] = useState<ArtisanConversation[]>(() => getConversations(artisanId));
  const [messages, setMessages] = useState<ArtisanMessage[]>(() => getMessages(artisanId));
  const [activeConv, setActiveConv] = useState<ArtisanConversation | null>(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(() => {
    setConversations(getConversations(artisanId));
    setMessages(getMessages(artisanId));
  }, [artisanId]);

  useEffect(() => {
    if (activeConv) {
      markConversationRead(artisanId, activeConv.id);
      refresh();
    }
  }, [activeConv, artisanId, refresh]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeConv]);

  const convMessages = useMemo(
    () => (activeConv ? messages.filter((m) => m.conversationId === activeConv.id) : []),
    [messages, activeConv],
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeConv) return;
    libSendMessage(artisanId, activeConv.id, draft.trim());
    setDraft("");
    refresh();
  };

  const participantTypeLabel: Record<string, string> = {
    customer: "Customer",
    "wholesale-buyer": "Wholesale Buyer",
    admin: "ETTE Admin",
    warehouse: "Warehouse Team",
  };

  const filteredConvs = conversations.filter(
    (c) => !search || c.participantName.toLowerCase().includes(search.toLowerCase()),
  );
  const totalUnread = conversations.reduce((s, c) => s + c.unreadCount, 0);

  return (
    <div className="flex h-[600px] overflow-hidden rounded-2xl border border-[#E8E2D9] bg-white">
      {/* Conversation list */}
      <div className="flex w-72 shrink-0 flex-col border-r border-[#E8E2D9]">
        <div className="border-b border-[#E8E2D9] p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Messages</h2>
            {totalUnread > 0 && (
              <span className="rounded-full bg-[#B89552] px-2 py-0.5 text-[10px] font-semibold text-white">
                {totalUnread}
              </span>
            )}
          </div>
          <div className="relative">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#77736C]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations"
              className="w-full rounded-lg border border-[#E8E2D9] bg-[#FAF8F3] py-1.5 pl-7 pr-3 text-xs"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {filteredConvs.length === 0 ? (
            <div className="p-4 text-center text-xs text-[#77736C]">No conversations yet</div>
          ) : (
            filteredConvs.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveConv(c)}
                className={cn(
                  "flex w-full items-start gap-2.5 border-b border-[#F3F0E9] p-3 text-left transition-colors hover:bg-[#FAF8F3]",
                  activeConv?.id === c.id && "bg-[#FAF8F3]",
                )}
              >
                <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#EAE2D5] text-sm font-semibold text-[#B89552]">
                  {c.participantName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="truncate text-xs font-semibold">{c.participantName}</p>
                    {c.unreadCount > 0 && (
                      <span className="size-1.5 rounded-full bg-[#B89552]" />
                    )}
                  </div>
                  <p className="text-[10px] text-[#77736C]">{participantTypeLabel[c.participantType]}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#77736C]">{c.lastMessage}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Message area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {activeConv ? (
          <>
            <div className="flex items-center gap-3 border-b border-[#E8E2D9] p-4">
              <div className="grid size-9 place-items-center rounded-full bg-[#EAE2D5] text-sm font-semibold text-[#B89552]">
                {activeConv.participantName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold">{activeConv.participantName}</p>
                <p className="text-xs text-[#77736C]">{participantTypeLabel[activeConv.participantType]}</p>
              </div>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {convMessages.length === 0 ? (
                <p className="text-center text-xs text-[#77736C]">No messages yet. Start the conversation.</p>
              ) : (
                convMessages.map((m) => (
                  <div
                    key={m.id}
                    className={cn("flex", m.senderType === "artisan" ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm",
                        m.senderType === "artisan"
                          ? "bg-[#2C4235] text-white"
                          : "bg-[#F3F0E9] text-[#262626]",
                      )}
                    >
                      {m.imageUrl && (
                        <img src={m.imageUrl} alt="" className="mb-2 max-h-40 rounded-lg object-cover" />
                      )}
                      <p>{m.body}</p>
                      <p className={cn("mt-1 text-[10px]", m.senderType === "artisan" ? "text-white/60" : "text-[#77736C]")}>
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={handleSend} className="flex gap-2 border-t border-[#E8E2D9] p-3">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type a message…"
                className="min-w-0 flex-1 rounded-full border border-[#E8E2D9] bg-[#FAF8F3] px-4 py-2 text-sm"
              />
              <Button
                type="submit"
                disabled={!draft.trim()}
                className="rounded-full bg-[#2C4235] text-white hover:bg-[#2C4235]/90"
              >
                <Send className="size-4" />
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center">
              <Inbox className="mx-auto mb-2 size-8 text-[#E8E2D9]" />
              <p className="text-sm text-[#77736C]">Select a conversation</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


// ---------------------------------------------------------------------------
// 8. MARKETING
// ---------------------------------------------------------------------------
function MarketingSection({ artisanId, displayName }: { artisanId: string; displayName: string }) {
  const { account } = useAccount();
  const products = getProducts(artisanId);
  const profileUrl = `${window.location.origin}/artisans#${artisanId}`;

  const copyLink = (url: string) => {
    navigator.clipboard.writeText(url).then(() => toast.success("Link copied to clipboard."));
  };

  return (
    <div className="max-w-3xl space-y-5">
      <Card>
        <SectionTitle helper="Used in your dashboard and seller profile">Profile picture</SectionTitle>
        <ProfileImageUpload src={account?.avatarUrl} name={displayName} size="lg" />
      </Card>
      <Card>
        <SectionTitle helper="Promote your work on other platforms">Share Your Profile</SectionTitle>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1 rounded-lg border border-[#E8E2D9] bg-[#FAF8F3] px-3 py-2 font-mono text-xs text-[#77736C]">
            {profileUrl}
          </div>
          <Button
            variant="outlineGold"
            onClick={() => copyLink(profileUrl)}
            className="shrink-0 rounded-full"
          >
            <Link2 className="size-4" /> Copy link
          </Button>
        </div>
        <p className="mt-3 text-xs text-[#77736C]">
          Share this link on Instagram, Facebook, WhatsApp, or by email to send buyers directly to your artisan storefront.
        </p>
      </Card>

      <Card>
        <SectionTitle helper="Individual product links">Product Links</SectionTitle>
        {products.filter((p) => p.status === "active").length === 0 ? (
          <Empty icon={Link2} title="No active products" copy="Activate products to generate shareable links." />
        ) : (
          <div className="space-y-3">
            {products.filter((p) => p.status === "active").map((pr) => {
              const url = `${window.location.origin}/marketplace?q=${encodeURIComponent(pr.name)}`;
              return (
                <div key={pr.id} className="flex items-center gap-3 rounded-xl border border-[#E8E2D9] p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{pr.name}</p>
                    <p className="truncate font-mono text-xs text-[#77736C]">{url}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => copyLink(url)} className="rounded-full">
                    Copy
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle helper="Performance at a glance">Product Impressions</SectionTitle>
        {products.length === 0 ? (
          <Empty icon={BarChart3} title="No products" copy="Add products to track impressions and clicks." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E8E2D9]">
                  {["Product", "Views", "Clicks", "Wishlist Adds", "Status"].map((h) => (
                    <th key={h} className="pb-2 pr-4 text-left text-xs font-medium text-[#77736C]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {products.map((pr) => (
                  <tr key={pr.id} className="border-b border-[#F3F0E9]">
                    <td className="max-w-[150px] truncate py-2.5 pr-4 font-medium">{pr.name || "Untitled"}</td>
                    <td className="py-2.5 pr-4">{pr.views}</td>
                    <td className="py-2.5 pr-4">{pr.clicks}</td>
                    <td className="py-2.5 pr-4">{pr.wishlistCount}</td>
                    <td className="py-2.5">
                      <StatusBadge status={pr.status} map={PRODUCT_STATUS_MAP} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle helper="QR codes for offline marketing">QR Codes</SectionTitle>
        <div className="rounded-xl bg-[#FAF8F3] p-4 text-center">
          <QrCode className="mx-auto mb-2 size-12 text-[#E8E2D9]" />
          <p className="text-sm text-[#77736C]">
            QR code generation will be available when the full marketing service is connected.
            Your profile URL for QR generation is:
          </p>
          <p className="mt-2 font-mono text-xs text-[#77736C]">{profileUrl}</p>
        </div>
      </Card>
    </div>
  );
}


// ---------------------------------------------------------------------------
// 9. ANALYTICS
// ---------------------------------------------------------------------------
function AnalyticsSection({ artisanId }: { artisanId: string }) {
  const orders = getOrders(artisanId);
  const products = getProducts(artisanId);
  const transactions = getTransactions(artisanId);
  const [period, setPeriod] = useState<"7d" | "30d" | "all">("30d");

  const cutoff = useMemo(() => {
    const now = new Date();
    if (period === "7d") { now.setDate(now.getDate() - 7); return now; }
    if (period === "30d") { now.setDate(now.getDate() - 30); return now; }
    return new Date(0);
  }, [period]);

  const filteredOrders = orders.filter((o) => new Date(o.orderDate) >= cutoff);
  const totalSales = filteredOrders.reduce((s, o) => s + o.totalUsd, 0);
  const avgOrderValue = filteredOrders.length ? totalSales / filteredOrders.length : 0;

  const byCountry = useMemo(() => {
    const map = new Map<string, number>();
    filteredOrders.forEach((o) => {
      map.set(o.customerCountry, (map.get(o.customerCountry) ?? 0) + o.totalUsd);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [filteredOrders]);

  const byProduct = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; qty: number }>();
    filteredOrders.forEach((o) => {
      const existing = map.get(o.productId) ?? { name: o.productName, revenue: 0, qty: 0 };
      map.set(o.productId, { name: o.productName, revenue: existing.revenue + o.totalUsd, qty: existing.qty + o.quantity });
    });
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  // Monthly earnings trend (last 6 months)
  const monthlyData = useMemo(() => {
    const months: { month: string; revenue: number; earnings: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const mo = orders.filter((o) => {
        const od = new Date(o.orderDate);
        return od.getFullYear() === d.getFullYear() && od.getMonth() === d.getMonth();
      });
      const revenue = mo.reduce((s, o) => s + o.totalUsd, 0);
      months.push({
        month: label,
        revenue: +revenue.toFixed(2),
        earnings: +(revenue * (1 - PLATFORM_COMMISSION_RATE)).toFixed(2),
      });
    }
    return months;
  }, [orders]);

  return (
    <div className="max-w-4xl space-y-5">
      {/* Period filter */}
      <div className="flex gap-2">
        {(["7d", "30d", "all"] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              period === p
                ? "bg-[#2C4235] text-white"
                : "border border-[#E8E2D9] text-[#77736C] hover:bg-[#FAF8F3]",
            )}
          >
            {p === "7d" ? "Last 7 days" : p === "30d" ? "Last 30 days" : "All time"}
          </button>
        ))}
      </div>

      {/* Top metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Sales" value={fmt(totalSales)} icon={TrendingUp} />
        <StatCard label="Orders" value={filteredOrders.length} icon={ShoppingBag} />
        <StatCard label="Avg Order Value" value={fmt(avgOrderValue)} icon={BarChart3} />
        <StatCard label="Countries Reached" value={byCountry.length} icon={Globe2} />
      </div>

      {/* Monthly revenue chart */}
      <Card>
        <SectionTitle helper="6-month revenue and earnings trend">Monthly Performance</SectionTitle>
        {orders.length === 0 ? (
          <Empty icon={BarChart3} title="No data yet" copy="Your monthly performance will appear as orders come in." />
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B89552" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#B89552" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="earnGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2C4235" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#2C4235" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v: number, n: string) => [fmt(v), n === "revenue" ? "Revenue" : "Earnings"]} />
                <Area type="monotone" dataKey="revenue" stroke="#B89552" strokeWidth={2} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="earnings" stroke="#2C4235" strokeWidth={2} fill="url(#earnGrad2)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* International sales + best-selling products */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <SectionTitle helper="Orders by destination country">International Sales</SectionTitle>
          {byCountry.length === 0 ? (
            <Empty icon={Globe2} title="No international data yet" copy="Country-level sales data appears as orders arrive." />
          ) : (
            <div className="space-y-2">
              {byCountry.map(([country, rev]) => (
                <div key={country} className="flex items-center justify-between rounded-lg border border-[#E8E2D9] p-3">
                  <span className="text-sm font-medium">{country}</span>
                  <span className="text-sm font-semibold">{fmt(rev)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle helper="Ranked by order revenue">Best-Selling Products</SectionTitle>
          {byProduct.length === 0 ? (
            <Empty icon={Package} title="No data yet" copy="Your top products by revenue appear here." />
          ) : (
            <div className="space-y-2">
              {byProduct.map((pr, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg border border-[#E8E2D9] p-3">
                  <span className="grid size-6 place-items-center rounded-full bg-[#EAE2D5] text-xs font-semibold text-[#B89552]">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{pr.name}</p>
                    <p className="text-xs text-[#77736C]">{pr.qty} units sold</p>
                  </div>
                  <span className="text-sm font-semibold">{fmt(pr.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Product analytics */}
      <Card>
        <SectionTitle helper="Engagement metrics per product">Product Analytics</SectionTitle>
        {products.length === 0 ? (
          <Empty icon={BarChart3} title="No products yet" copy="Add products to see view and click analytics." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E8E2D9]">
                  {["Product", "Views", "Clicks", "Wishlist", "Conv. Rate", "Stock"].map((h) => (
                    <th key={h} className="pb-2 pr-4 text-left text-xs font-medium text-[#77736C]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {products.map((pr) => (
                  <tr key={pr.id} className="border-b border-[#F3F0E9]">
                    <td className="max-w-[140px] truncate py-2.5 pr-4 font-medium">{pr.name || "Untitled"}</td>
                    <td className="py-2.5 pr-4">{pr.views}</td>
                    <td className="py-2.5 pr-4">{pr.clicks}</td>
                    <td className="py-2.5 pr-4">{pr.wishlistCount}</td>
                    <td className="py-2.5 pr-4">
                      {pr.views > 0 ? `${((pr.clicks / pr.views) * 100).toFixed(1)}%` : "—"}
                    </td>
                    <td className="py-2.5 pr-4">{pr.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}


// ---------------------------------------------------------------------------
// 10. EARNINGS & PAYMENTS
// ---------------------------------------------------------------------------
function EarningsSection({ artisanId }: { artisanId: string }) {
  const [transactions, setTransactions] = useState<ArtisanTransaction[]>(() =>
    getTransactions(artisanId).slice().reverse(),
  );
  const [payouts, setPayouts] = useState<ArtisanPayout[]>(() =>
    getPayouts(artisanId).slice().reverse(),
  );
  const [tab, setTab] = useState<"transactions" | "payouts" | "withdraw">("transactions");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CBE Birr / Mobile Money");
  const earnings = computeEarnings(artisanId);

  const refresh = () => {
    setTransactions(getTransactions(artisanId).slice().reverse());
    setPayouts(getPayouts(artisanId).slice().reverse());
  };

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(withdrawAmount);
    if (!amount || amount <= 0) {
      toast.error("Enter a valid withdrawal amount.");
      return;
    }
    if (amount > earnings.availableBalanceUsd) {
      toast.error("Amount exceeds available balance.");
      return;
    }
    requestPayout(artisanId, amount, paymentMethod);
    setWithdrawAmount("");
    refresh();
    toast.success("Withdrawal request submitted. ETTE will process it.");
  };

  const txStatusMap = { pending: "Pending", processing: "Processing", paid: "Paid", failed: "Failed", "on-hold": "On Hold" };
  const payoutStatusMap = { pending: "Pending", processing: "Processing", paid: "Paid", failed: "Failed", "on-hold": "On Hold" };

  return (
    <div className="max-w-4xl space-y-5">
      {/* Earnings summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Revenue" value={fmt(earnings.totalRevenueUsd)} note="All product sales" icon={TrendingUp} />
        <StatCard label="Platform Commission" value={fmt(earnings.totalCommissionUsd)} note={`${(PLATFORM_COMMISSION_RATE * 100).toFixed(0)}% of revenue`} icon={CircleDollarSign} />
        <StatCard label="Net Earnings" value={fmt(earnings.totalNetEarningsUsd)} note="After all deductions" icon={CircleDollarSign} highlight />
        <StatCard label="Paid Out" value={fmt(earnings.paidOutUsd)} note="Completed payouts" icon={ArrowDownToLine} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available Balance" value={fmt(earnings.availableBalanceUsd)} note="Ready to withdraw" icon={CircleDollarSign} highlight />
        <StatCard label="Pending Balance" value={fmt(earnings.pendingBalanceUsd)} note="Awaiting clearance" icon={Loader2} />
        <StatCard label="Shipping Deductions" value={fmt(earnings.totalShippingDeductionsUsd)} note="Logistics charges applied" icon={Package} />
      </div>

      {/* Commission transparency notice */}
      <div className="flex items-start gap-3 rounded-xl bg-[#EAE2D5]/50 p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-[#B89552]" />
        <div>
          <p className="text-sm font-medium">How your earnings are calculated</p>
          <p className="mt-0.5 text-xs text-[#77736C]">
            Your earnings = Product revenue − Platform commission ({(PLATFORM_COMMISSION_RATE * 100).toFixed(0)}%) − Shipping deductions − Other applicable deductions.
            All transaction records are immutable once created. Contact ETTE admin to dispute any entry.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-[#E8E2D9] bg-[#FAF8F3] p-1">
        {[
          { id: "transactions" as const, label: "Transaction History" },
          { id: "payouts" as const, label: "Payment History" },
          { id: "withdraw" as const, label: "Withdraw" },
        ].map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
              tab === id ? "bg-white shadow-sm text-[#262626]" : "text-[#77736C] hover:text-[#262626]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Transactions */}
      {tab === "transactions" && (
        <Card>
          <SectionTitle helper="All financial records for your account">Transaction History</SectionTitle>
          {transactions.length === 0 ? (
            <Empty icon={CircleDollarSign} title="No transactions yet" copy="Transactions are recorded automatically when orders are completed." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8E2D9]">
                    {["ID", "Order", "Product", "Revenue", "Commission", "Shipping", "Other", "Net Earnings", "Date", "Status"].map((h) => (
                      <th key={h} className="pb-2 pr-3 text-left text-xs font-medium text-[#77736C] whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-[#F3F0E9]">
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#77736C]">#{tx.id.slice(0, 6)}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#77736C]">#{tx.orderId.slice(0, 6)}</td>
                      <td className="max-w-[120px] truncate py-2.5 pr-3 text-xs">{tx.productName}</td>
                      <td className="py-2.5 pr-3 text-xs">{fmt(tx.productRevenueUsd)}</td>
                      <td className="py-2.5 pr-3 text-xs text-red-600">−{fmt(tx.platformCommissionUsd)}</td>
                      <td className="py-2.5 pr-3 text-xs text-red-600">−{fmt(tx.shippingDeductionUsd)}</td>
                      <td className="py-2.5 pr-3 text-xs text-red-600">−{fmt(tx.otherDeductionsUsd)}</td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-[#2C4235]">{fmt(tx.netEarningsUsd)}</td>
                      <td className="py-2.5 pr-3 text-xs text-[#77736C] whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString()}
                      </td>
                      <td className="py-2.5">
                        <StatusBadge status={tx.paymentStatus} map={txStatusMap} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Payouts */}
      {tab === "payouts" && (
        <Card>
          <SectionTitle helper="Completed and pending payouts">Payment History</SectionTitle>
          {payouts.length === 0 ? (
            <Empty icon={ArrowDownToLine} title="No payouts yet" copy="Your payout requests and their status will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E8E2D9]">
                    {["Payout ID", "Amount", "Method", "Requested", "Paid", "Reference", "Status"].map((h) => (
                      <th key={h} className="pb-2 pr-4 text-left text-xs font-medium text-[#77736C]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((po) => (
                    <tr key={po.id} className="border-b border-[#F3F0E9]">
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#77736C]">#{po.id.slice(0, 8)}</td>
                      <td className="py-2.5 pr-4 font-semibold">{fmt(po.amountUsd)}</td>
                      <td className="py-2.5 pr-4 text-xs">{po.paymentMethod}</td>
                      <td className="py-2.5 pr-4 text-xs text-[#77736C]">
                        {new Date(po.requestedAt).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#77736C]">
                        {po.paidAt ? new Date(po.paidAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#77736C]">
                        {po.transactionRef ?? "—"}
                      </td>
                      <td className="py-2.5">
                        <StatusBadge status={po.status} map={payoutStatusMap} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Withdrawal request */}
      {tab === "withdraw" && (
        <Card className="max-w-lg">
          <SectionTitle helper="Request a payout to your registered payment method">Request Withdrawal</SectionTitle>
          <div className="mb-4 rounded-xl bg-[#EAE2D5]/50 p-4">
            <p className="text-xs text-[#77736C]">Available balance</p>
            <p className="mt-1 text-3xl font-semibold text-[#2C4235]">{fmt(earnings.availableBalanceUsd)}</p>
          </div>
          {earnings.availableBalanceUsd <= 0 ? (
            <p className="text-sm text-[#77736C]">
              No balance available for withdrawal at this time. Balance becomes available once transactions are cleared by ETTE.
            </p>
          ) : (
            <form onSubmit={handleWithdraw} className="space-y-4">
              <label className="block space-y-1 text-sm font-medium">
                Withdrawal amount (USD)
                <Input
                  required
                  type="number"
                  min={1}
                  step={0.01}
                  max={earnings.availableBalanceUsd}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="mt-1 font-normal"
                  placeholder="0.00"
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Payment method
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-white px-3 text-sm font-normal"
                >
                  <option>CBE Birr / Mobile Money</option>
                  <option>Telebirr</option>
                  <option>Bank Transfer (CBE)</option>
                  <option>Bank Transfer (Awash Bank)</option>
                  <option>International Wire Transfer</option>
                </select>
              </label>
              <div className="flex items-start gap-2 rounded-xl bg-[#FAF8F3] p-3 text-xs text-[#77736C]">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-[#B89552]" />
                <p>
                  Withdrawal requests are reviewed by ETTE before processing. Processing time depends on the payment method and may take 1–5 business days.
                </p>
              </div>
              <Button className="w-full rounded-full bg-[#2C4235] text-white hover:bg-[#2C4235]/90">
                <ArrowDownToLine className="size-4" /> Request withdrawal
              </Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// 11. SETTINGS
// ---------------------------------------------------------------------------
function SettingsSection({ artisanId, account }: { artisanId: string; account: ReturnType<typeof useAccount>["account"] }) {
  const { updateProfile, updateCredentials } = useAccount();
  const [form, setForm] = useState({
    name: account?.businessName ?? account?.displayName ?? "",
    description: account?.storeDescription ?? "",
    url: account?.storeUrl ?? "",
  });
  const [creds, setCreds] = useState({ current: "", email: "", password: "" });
  const [saved, setSaved] = useState(false);

  if (!account) return null;

  return (
    <div className="max-w-3xl space-y-5">
      <Card>
        <SectionTitle helper="Your store settings">Workshop & Store Settings</SectionTitle>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try { await updateProfile({
              businessName: form.name,
              displayName: form.name,
              storeDescription: form.description,
              storeUrl: form.url,
            });
            setSaved(true);
            toast.success("Settings saved.");
            setTimeout(() => setSaved(false), 3000);
            } catch (error) { toast.error(error instanceof Error ? error.message : "Settings could not be saved."); }
          }}
          className="space-y-4"
        >
          <label className="block space-y-1 text-sm font-medium">
            Workshop / business name
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 font-normal"
            />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            Store description
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={4}
              className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
            />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            Business category
            <select
              value={account.businessType ?? "artisan"}
              disabled
              className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-[#FAF8F3] px-3 text-sm font-normal"
            >
              <option value="artisan">Artisan / creator</option>
              <option value="cooperative">Cooperative / collective</option>
              <option value="brand">Independent brand</option>
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium">
            Country
            <Input value={account.country} disabled className="mt-1 font-normal" />
          </label>
          <div className="flex items-center gap-3">
            <Button className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">Save settings</Button>
            {saved && <span className="text-xs text-[#77736C]">Saved</span>}
          </div>
        </form>
      </Card>

      <Card>
        <SectionTitle helper="Update your sign-in credentials">Account Security</SectionTitle>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await updateCredentials({
                currentPassword: creds.current,
                ...(creds.email ? { email: creds.email } : {}),
                ...(creds.password ? { password: creds.password } : {}),
              });
              setCreds({ current: "", email: "", password: "" });
              toast.success("Credentials updated.");
            } catch (err) {
              toast.error((err as Error).message);
            }
          }}
          className="space-y-4"
        >
          <label className="block space-y-1 text-sm font-medium">
            Current password
            <Input
              required
              type="password"
              value={creds.current}
              onChange={(e) => setCreds({ ...creds, current: e.target.value })}
              className="mt-1 font-normal"
            />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            New email (leave blank to keep current)
            <Input
              type="email"
              value={creds.email}
              onChange={(e) => setCreds({ ...creds, email: e.target.value })}
              className="mt-1 font-normal"
              placeholder={account.email}
            />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            New password (leave blank to keep current)
            <Input
              type="password"
              value={creds.password}
              onChange={(e) => setCreds({ ...creds, password: e.target.value })}
              className="mt-1 font-normal"
            />
          </label>
          <Button className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">Update credentials</Button>
        </form>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 12. HELP & SUPPORT
// ---------------------------------------------------------------------------
function HelpSection() {
  const faqs = [
    {
      q: "How do I get paid for my sales?",
      a: "ETTE processes payments after orders are confirmed and products are collected from your workshop. You can track your earnings in the Earnings & Payments section and request withdrawals once your balance clears.",
    },
    {
      q: "What is the platform commission?",
      a: `ORIGIN charges a ${(PLATFORM_COMMISSION_RATE * 100).toFixed(0)}% commission on each sale. This covers marketplace operations, payment processing, and international logistics coordination.`,
    },
    {
      q: "How does international shipping work?",
      a: "ETTE coordinates all international shipping from Ethiopia. Once you mark an order as 'Ready for Collection', the ETTE warehouse team takes over export, customs, and international delivery.",
    },
    {
      q: "How do I get verified as an artisan?",
      a: "Complete your artisan profile to 100% and submit a verification request through the My Artisan Profile section. ETTE staff will review your profile and issue a Verified Artisan badge.",
    },
    {
      q: "Can I add products in multiple currencies?",
      a: "Products are listed in USD for international buyers. ETB pricing support is on our roadmap.",
    },
    {
      q: "How do I handle a wholesale request?",
      a: "Review the request in Wholesale Requests, send a quotation with your pricing and terms, and negotiate through messages. Accepting a request starts the confirmation process with ETTE.",
    },
  ];

  return (
    <div className="max-w-2xl space-y-5">
      <Card>
        <SectionTitle helper="Common questions from artisans">Frequently Asked Questions</SectionTitle>
        <div className="space-y-3">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group rounded-xl border border-[#E8E2D9]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-medium text-sm">
                {q}
                <ChevronRight className="size-4 shrink-0 text-[#77736C] transition-transform group-open:rotate-90" />
              </summary>
              <div className="border-t border-[#E8E2D9] px-4 pb-4 pt-3 text-sm text-[#77736C] leading-6">
                {a}
              </div>
            </details>
          ))}
        </div>
      </Card>
      <Card>
        <SectionTitle helper="Reach the ETTE team">Contact Support</SectionTitle>
        <div className="space-y-3 text-sm">
          <p className="text-[#77736C]">
            For urgent matters, platform issues, or account questions, contact ETTE support directly.
          </p>
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-[#B89552]" />
            <a href="mailto:support@ette.com" className="text-[#2C4235] underline underline-offset-2">
              support@ette.com
            </a>
          </div>
          <Button
            onClick={() => window.location.assign("/help")}
            variant="outlineGold"
            className="rounded-full"
          >
            Open help center
          </Button>
        </div>
      </Card>
    </div>
  );
}


// ---------------------------------------------------------------------------
// ROOT EXPORT — ArtisanWorkspace
// ---------------------------------------------------------------------------
export function ArtisanWorkspace({
  active,
  account,
  onNavigate,
}: {
  active: string;
  account: NonNullable<ReturnType<typeof useAccount>["account"]>;
  onNavigate: (section: string) => void;
}) {
  const artisanId = account.id;

  switch (active) {
    case "Overview":
      return (
        <OverviewSection
          artisanId={artisanId}
          displayName={account.displayName}
          businessName={account.businessName ?? ""}
          onNavigate={onNavigate}
        />
      );
    case "My Artisan Profile":
    case "My Store":
      return (
        <ArtisanProfileSection
          artisanId={artisanId}
          displayName={account.displayName}
          country={account.country}
        />
      );
    case "Products":
      return <ProductsSection artisanId={artisanId} displayName={account.displayName} />;
    case "Orders":
      return <OrdersSection artisanId={artisanId} />;
    case "Wholesale Requests":
      return <WholesaleSection artisanId={artisanId} />;
    case "Messages":
      return <MessagesSection artisanId={artisanId} displayName={account.displayName} />;
    case "Marketing":
      return <MarketingSection artisanId={artisanId} displayName={account.displayName} />;
    case "Analytics":
      return <AnalyticsSection artisanId={artisanId} />;
    case "Earnings & Payments":
      return <EarningsSection artisanId={artisanId} />;
    case "Settings":
      return <SettingsSection artisanId={artisanId} account={account} />;
    case "Help & Support":
      return <HelpSection />;
    default:
      return (
        <Card className="max-w-2xl">
          <SectionTitle>{active}</SectionTitle>
          <Empty title="Coming soon" copy="This section is under development." />
        </Card>
      );
  }
}
