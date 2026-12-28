import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Clock,
  CreditCard,
  Globe2,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  EmptyState,
  ErrorBanner,
  KpiCard,
  LoadingState,
  Panel,
  SectionHeader,
  StatusBadge,
} from "./AdminUI";
import {
  formatDate,
  formatLabel,
  formatMinor,
  formatMoneyBuckets,
  formatRelative,
} from "./format";
import type { AdminSection, OverviewData } from "./types";

export function ExecutiveDashboard({
  data,
  isPending,
  error,
  onRetry,
  from,
  to,
  granularity,
  onFromChange,
  onToChange,
  onGranularityChange,
  onNavigate,
}: {
  data?: OverviewData;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  from: string;
  to: string;
  granularity: "day" | "week" | "month" | "year";
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onGranularityChange: (value: "day" | "week" | "month" | "year") => void;
  onNavigate: (section: AdminSection, recordId?: string) => void;
}) {
  return (
    <div>
      <SectionHeader
        eyebrow="Executive Overview"
        title="Marketplace control center"
        description="Real-time metrics across buyers, Ethiopian artisans, B2B wholesale, orders, and financial ledger records."
        actions={
          <>
            <select
              aria-label="Trend granularity"
              value={granularity}
              onChange={(e) => onGranularityChange(e.target.value as "day" | "week" | "month" | "year")}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 focus:border-[#C8963E] focus:outline-none"
            >
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
              <option value="year">Yearly</option>
            </select>
            <input
              type="date"
              aria-label="From date"
              value={from}
              onChange={(e) => onFromChange(e.target.value)}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700 focus:border-[#C8963E] focus:outline-none"
            />
            <span className="text-xs text-stone-400">to</span>
            <input
              type="date"
              aria-label="To date"
              value={to}
              onChange={(e) => onToChange(e.target.value)}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700 focus:border-[#C8963E] focus:outline-none"
            />
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </>
        }
      />

      {isPending ? (
        <Panel><LoadingState label="Aggregating live marketplace metrics…" /></Panel>
      ) : error ? (
        <Panel><ErrorBanner error={error} onRetry={onRetry} /></Panel>
      ) : !data ? (
        <Panel><EmptyState title="No overview data available" /></Panel>
      ) : (
        <div className="space-y-6">
          {Array.isArray(data.alerts) && data.alerts.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {data.alerts.slice(0, 6).map((alert) => (
                <button
                  key={`${alert.target}-${alert.title}`}
                  type="button"
                  onClick={() => onNavigate(alert.target)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition hover:shadow-sm ${
                    alert.severity === "high"
                      ? "border-rose-200 bg-rose-50/70 text-rose-900"
                      : "border-amber-200 bg-amber-50/70 text-amber-900"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {alert.severity === "high" ? (
                      <ShieldAlert size={16} className="shrink-0 text-rose-600" />
                    ) : (
                      <AlertTriangle size={16} className="shrink-0 text-amber-600" />
                    )}
                    <span className="truncate text-xs font-medium">{alert.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold tabular-nums shadow-xs">
                      {alert.count}
                    </span>
                    <ArrowRight size={13} />
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Registered Users"
              value={data.totals.users}
              sub={`${data.totals.buyers} buyers (${data.totals.businessBuyers} business) · ${data.totals.sellers} sellers`}
              icon={Users}
              onClick={() => onNavigate("users")}
            />
            <KpiCard
              label="Artisans & Suppliers"
              value={data.totals.sellers}
              sub={`${data.totals.artisans} artisans · ${data.totals.suppliers} suppliers · ${data.totals.verifiedSellers} verified`}
              icon={Store}
              accent="gold"
              onClick={() => onNavigate("sellers")}
            />
            <KpiCard
              label="Published Catalog"
              value={data.totals.activeProducts}
              sub={`${data.totals.products} total · ${data.totals.pendingProducts} awaiting approval`}
              icon={Boxes}
              onClick={() => onNavigate("products")}
            />
            <KpiCard
              label="Orders in Period"
              value={data.totals.orders}
              sub={`${data.totals.ordersAwaitingFulfillment} awaiting fulfillment · ${data.totals.openRfqs} open RFQs`}
              icon={ShoppingBag}
              onClick={() => onNavigate("orders")}
            />
            <KpiCard
              label="Gross Merchandise Value (GMV)"
              value={formatMoneyBuckets(data.finance.gmv)}
              sub={`Retail: ${formatMoneyBuckets(data.finance.retailSales)} · Wholesale: ${formatMoneyBuckets(data.finance.wholesaleSales)}`}
              icon={TrendingUp}
              accent="gold"
              onClick={() => onNavigate("analytics")}
            />
            <KpiCard
              label="Platform Commissions"
              value={formatMoneyBuckets(data.finance.commissions)}
              sub={`Net platform revenue: ${formatMoneyBuckets(data.finance.netPlatformRevenue)}`}
              icon={Wallet}
              accent="success"
              onClick={() => onNavigate("ledger")}
            />
            <KpiCard
              label="Refunds & Disputes"
              value={data.finance.pendingRefunds + data.finance.disputedPayments}
              sub={`${data.finance.pendingRefunds} pending refunds · ${formatMoneyBuckets(data.finance.refunds)} refunded`}
              icon={CreditCard}
              accent={data.finance.pendingRefunds + data.finance.disputedPayments > 0 ? "danger" : "default"}
              onClick={() => onNavigate("refunds")}
            />
            <KpiCard
              label="Operations Queue"
              value={data.totals.opsTotalCount}
              sub={`${data.logistics.delayedShipments} delayed · ${data.finance.pendingPayouts} payouts · ${data.totals.openTickets} tickets`}
              icon={Clock}
              accent={data.totals.opsTotalCount > 0 ? "danger" : "success"}
              onClick={() => onNavigate("operations")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate("sellers")}
              className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-left hover:border-[#C8963E]/60"
            >
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">Seller Applications</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{data.totals.pendingSellers + data.totals.underReviewSellers}</p>
              </div>
              <Store size={18} className="text-[#C8963E]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("products")}
              className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-left hover:border-[#C8963E]/60"
            >
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">Products Pending Review</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{data.totals.pendingProducts}</p>
              </div>
              <PackageCheck size={18} className="text-[#C8963E]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("payouts")}
              className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-left hover:border-[#C8963E]/60"
            >
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">Outstanding Payouts</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{formatMoneyBuckets(data.finance.outstandingPayoutAmount)}</p>
              </div>
              <ArrowUpRight size={18} className="text-[#C8963E]" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("shipments")}
              className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-left hover:border-[#C8963E]/60"
            >
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">Active / Delayed Shipments</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {data.logistics.activeShipments}{" "}
                  <span className="text-sm font-medium text-rose-600">({data.logistics.delayedShipments} delayed)</span>
                </p>
              </div>
              <Truck size={18} className="text-[#C8963E]" />
            </button>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel
              title="GMV & order trend"
              description={`Minor-unit totals converted to major display units (${data.range.granularity})`}
            >
              {data.trends.sales.length === 0 ? (
                <EmptyState
                  title="No order activity in this period"
                  description="GMV and order volume trends will plot here automatically once orders are placed."
                />
              ) : (
                <div className="h-64 p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={data.trends.sales.map((s) => ({
                        period: s.period,
                        gmv: Number(s.gmvMinorUnits) / 100,
                        retail: Number(s.retailMinorUnits) / 100,
                        wholesale: Number(s.wholesaleMinorUnits) / 100,
                        orders: s.orders,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#78716c" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#78716c" }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="gmv" name="Total GMV" stroke="#141311" fill="#C8963E" fillOpacity={0.22} strokeWidth={2} />
                      <Area type="monotone" dataKey="wholesale" name="Wholesale" stroke="#C8963E" fill="#C8963E" fillOpacity={0.12} strokeWidth={1.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel
              title="User registration trend"
              description="New accounts created within the selected date range"
            >
              {data.trends.registrations.length === 0 ? (
                <EmptyState
                  title="No registrations in this period"
                  description="Adjust the date range to inspect account acquisition history."
                />
              ) : (
                <div className="h-64 p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.trends.registrations}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#78716c" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#78716c" }} />
                      <Tooltip />
                      <Bar dataKey="count" name="New Users" fill="#141311" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Panel title="Order status distribution" description="Breakdown of orders in selected period">
              {data.ordersByStatus.every((r) => r.count === 0) ? (
                <EmptyState title="No orders yet" description="Orders grouped by lifecycle status will appear here." />
              ) : (
                <div className="space-y-3 p-5">
                  {data.ordersByStatus.filter((r) => r.count > 0).map((row) => {
                    const max = Math.max(1, ...data.ordersByStatus.map((o) => o.count));
                    return (
                      <div key={row.status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-stone-700">{formatLabel(row.status)}</span>
                          <span className="font-semibold tabular-nums text-[#141311]">{row.count}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-stone-100">
                          <div className="h-1.5 rounded-full bg-[#C8963E]" style={{ width: `${Math.max(4, (row.count / max) * 100)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            <Panel
              title="Seller geographic origin"
              description="Registered artisans, cooperatives, and suppliers"
              actions={<Globe2 size={15} className="text-stone-400" />}
            >
              {data.sellersByCountry.length === 0 ? (
                <EmptyState title="No sellers yet" />
              ) : (
                <div className="divide-y divide-stone-100 px-5 py-2">
                  {data.sellersByCountry.map((row) => (
                    <div key={row.country} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="text-stone-700">{row.country}</span>
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-stone-800">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Active catalog by category" description="Published listings across categories">
              {data.productsByCategory.length === 0 ? (
                <EmptyState title="No active listings" description="Approved products will appear grouped by category." />
              ) : (
                <div className="divide-y divide-stone-100 px-5 py-2">
                  {data.productsByCategory.map((row) => (
                    <div key={row.categoryId ?? "uncat"} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="truncate text-stone-700">{row.category}</span>
                      <span className="text-xs font-semibold tabular-nums text-stone-800">{row.count} items</span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel
            title="Financial clarity breakdown"
            description="GMV, platform commissions, seller earnings, refunds, and net platform revenue kept explicitly separate by currency."
          >
            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "GMV", value: formatMoneyBuckets(data.finance.gmv), note: "Total buyer order value" },
                { label: "Platform Commissions", value: formatMoneyBuckets(data.finance.commissions), note: "Gross platform revenue" },
                { label: "Seller Earnings", value: formatMoneyBuckets(data.finance.sellerEarnings), note: "Net payable to sellers" },
                { label: "Succeeded Refunds", value: formatMoneyBuckets(data.finance.refunds), note: "Returned to buyers" },
                { label: "Net Platform Revenue", value: formatMoneyBuckets(data.finance.netPlatformRevenue), note: "Commissions minus refunds" },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-stone-100 bg-[#F8F7F4] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">{item.label}</p>
                  <p className="mt-2 text-lg font-semibold tabular-nums text-[#141311]">{item.value}</p>
                  <p className="mt-1 text-[11px] text-stone-500">{item.note}</p>
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid gap-5 xl:grid-cols-3">
            <Panel
              title="Recent orders"
              actions={
                <button type="button" onClick={() => onNavigate("orders")} className="text-xs font-semibold text-[#9a6f20] hover:underline">
                  View all
                </button>
              }
            >
              {data.recentOrders.length === 0 ? (
                <EmptyState title="No orders recorded yet" />
              ) : (
                <div className="divide-y divide-stone-100">
                  {data.recentOrders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onNavigate("orders", o.id)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-stone-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#141311]">{o.buyerName}</p>
                        <p className="truncate text-xs text-stone-500">
                          {formatLabel(o.buyerType)} · {formatRelative(o.placedAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold tabular-nums text-[#141311]">
                          {formatMinor(o.totalMinorUnits, o.currency)}
                        </p>
                        <div className="mt-1"><StatusBadge status={o.status} /></div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Panel>

            <Panel
              title="Recent registrations"
              actions={
                <button type="button" onClick={() => onNavigate("users")} className="text-xs font-semibold text-[#9a6f20] hover:underline">
                  View all
                </button>
              }
            >
              {data.recentRegistrations.length === 0 ? (
                <EmptyState title="No registrations yet" />
              ) : (
                <div className="divide-y divide-stone-100">
                  {data.recentRegistrations.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onNavigate("users", u.id)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-stone-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#141311]">{u.email}</p>
                        <p className="text-xs text-stone-500">
                          {u.roles.map(formatLabel).join(", ")} · {formatDate(u.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={u.status} />
                    </button>
                  ))}
                </div>
              )}
            </Panel>

            <Panel
              title="Recent platform activity"
              actions={
                <button type="button" onClick={() => onNavigate("audit")} className="text-xs font-semibold text-[#9a6f20] hover:underline">
                  Audit log
                </button>
              }
            >
              {data.recentActivities.length === 0 ? (
                <EmptyState title="No administrative actions logged" />
              ) : (
                <div className="divide-y divide-stone-100">
                  {data.recentActivities.map((a) => (
                    <div key={a.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[#141311]">
                          {formatLabel(a.action)}
                        </span>
                        <span className="shrink-0 text-[11px] text-stone-400">
                          {formatRelative(a.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-stone-500">
                        {a.resource} · by {a.actorEmail}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {data.topSellers.length > 0 && (
            <Panel title="Top-performing artisans & suppliers" description="Ranked by order value in selected period">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                    <tr>
                      <th className="px-5 py-3">Seller</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Origin</th>
                      <th className="px-5 py-3 text-right">Orders</th>
                      <th className="px-5 py-3 text-right">GMV</th>
                      <th className="px-5 py-3 text-right">Commission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {data.topSellers.map((s) => (
                      <tr key={`${s.sellerProfileId}-${s.currency}`} className="hover:bg-stone-50">
                        <td className="px-5 py-3 font-medium text-[#141311]">{s.businessName}</td>
                        <td className="px-5 py-3 text-xs text-stone-600">{formatLabel(s.sellerType)}</td>
                        <td className="px-5 py-3 text-xs text-stone-600">{s.country ?? "—"}</td>
                        <td className="px-5 py-3 text-right tabular-nums">{s.orders}</td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatMinor(s.gmvMinorUnits, s.currency)}</td>
                        <td className="px-5 py-3 text-right tabular-nums text-emerald-700">{formatMinor(s.commissionMinorUnits, s.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
