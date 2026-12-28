import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import { downloadAdminCsv, formatDate, formatLabel, formatMoneyBuckets, formatUptime } from "./format";
import { EmptyState, ErrorBanner, FilterTabs, LoadingState, Panel, SectionHeader, StatusBadge } from "./AdminUI";

type PlatformTab = "analytics" | "reports" | "settings" | "integrations" | "health";
type Entry = Record<string, unknown> & { id: string };

export function AdminPlatformModule({ permissions }: { permissions: string[] }) {
  const tabs: { id: PlatformTab; label: string; permission: string }[] = [
    { id: "analytics", label: "Analytics & insights", permission: "dashboard:read" },
    { id: "reports", label: "Reports center", permission: "dashboard:read" },
    { id: "settings", label: "Platform settings", permission: "settings.manage" },
    { id: "integrations", label: "Integrations", permission: "settings.manage" },
    { id: "health", label: "System health", permission: "settings.manage" },
  ];
  const visible = tabs.filter((item) => permissions.includes("*") || permissions.includes(item.permission));
  const [tab, setTab] = useState<PlatformTab>(visible[0]?.id ?? "analytics");
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportType, setReportType] = useState("orders");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-platform", tab, from, to],
    enabled: visible.some((item) => item.id === tab),
    queryFn: () => tab === "analytics"
      ? apiRequest<Record<string, unknown>>(`/admin/analytics?from=${from}&to=${to}`)
      : tab === "settings" ? apiRequest<{ items: Entry[] }>("/admin/settings")
        : apiRequest<Record<string, unknown>>(`/admin/${tab === "integrations" ? "integrations" : "system-health"}`),
  });

  async function exportReport() {
    setBusy(true);
    try { await downloadAdminCsv(`/admin/reports/${reportType}/export?from=${from}&to=${to}`, `origin-${reportType}-${to}.csv`); toast.success("Report downloaded."); }
    catch (error) { toast.error((error as Error).message); }
    finally { setBusy(false); }
  }

  return <div>
    <SectionHeader eyebrow="Growth & platform operations" title="Insights & platform operations" description="Explore database-backed marketplace analytics, export CSV reports, inspect redacted integrations, and check live service health." />
    <div className="mb-4 overflow-x-auto"><FilterTabs value={tab} onChange={(value) => setTab(value as PlatformTab)} tabs={visible.map((item) => ({ value: item.id, label: item.label }))} /></div>
    {(tab === "analytics" || tab === "reports") && (
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label className="text-xs text-stone-500">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 block h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-800" /></label>
        <label className="text-xs text-stone-500">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 block h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-800" /></label>
        {tab === "reports" && <>
          <label className="text-xs text-stone-500">Report<select value={reportType} onChange={(event) => setReportType(event.target.value)} className="mt-1 block h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm">{["orders", "users", "sellers", "products", "payments", "payouts", "refunds", "wholesale", "shipments", "ledger", "audit"].map((value) => <option key={value}>{value}</option>)}</select></label>
          <button type="button" disabled={busy} onClick={() => void exportReport()} className="h-9 rounded-lg bg-[#141311] px-4 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Preparing…" : "Download CSV"}</button>
        </>}
      </div>
    )}
    <Panel title={tab === "analytics" ? "Marketplace analytics" : tab === "reports" ? "Reports center" : formatLabel(tab)}>
      {query.isPending ? <LoadingState /> : query.error ? <ErrorBanner error={query.error} onRetry={() => void query.refetch()} /> : tab === "analytics" ? <AnalyticsView data={query.data as Record<string, unknown>} /> : tab === "reports" ? <div className="p-5 text-sm text-stone-600">Choose a report type and date range, then download the generated CSV from live marketplace records. Amounts retain their currency and minor-unit representation.</div> : tab === "settings" ? <SettingsView entries={(query.data as { items: Entry[] }).items} onSave={async (key, value) => { try { await apiRequest("/admin/settings", { method: "PATCH", body: JSON.stringify({ key, value }) }); toast.success("Setting saved and audited."); await client.invalidateQueries({ queryKey: ["admin-platform"] }); } catch (error) { toast.error((error as Error).message); } }} /> : tab === "integrations" ? <IntegrationsView data={query.data as Record<string, unknown>} /> : <HealthView data={query.data as Record<string, unknown>} />}
    </Panel>
  </div>;
}

function AnalyticsView({ data }: { data: Record<string, unknown> }) {
  const overview = data["overview"] as Record<string, unknown> | undefined;
  const totals = overview?.["totals"] as Record<string, unknown> | undefined;
  const finance = overview?.["finance"] as Record<string, unknown> | undefined;
  const conversion = data["conversion"] as Record<string, unknown> | undefined;
  const groups = [
    ["Wholesale RFQs", data["wholesaleByStatus"]], ["Seller types", data["sellersByType"]],
    ["Buyer countries", data["buyersByCountry"]], ["Product statuses", data["productsByStatus"]],
  ] as [string, unknown][];
  return <div className="space-y-5 p-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Users registered in period" value={conversion?.["registeredUsersInPeriod"]} /><Metric label="Orders placed" value={conversion?.["ordersPlacedInPeriod"]} /><Metric label="Paid orders" value={conversion?.["paidOrdersInPeriod"]} /><Metric label="Order to paid rate" value={`${String(conversion?.["orderToPaidRatePct"] ?? 0)}%`} /></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Total buyers" value={totals?.["buyers"]} /><Metric label="Verified sellers" value={totals?.["verifiedSellers"]} /><Metric label="Published products" value={totals?.["activeProducts"]} /><Metric label="Orders awaiting fulfillment" value={totals?.["ordersAwaitingFulfillment"]} /></div>
    <div className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">Revenue and activity</h4><div className="mt-3 grid gap-2 sm:grid-cols-2"><Metric label="GMV by currency" value={formatMoneyBuckets(finance?.["gmv"] as { currency: string; amountMinorUnits: string }[] | undefined)} /><Metric label="Platform commissions" value={formatMoneyBuckets(finance?.["commissions"] as { currency: string; amountMinorUnits: string }[] | undefined)} /></div></div>
    <div className="grid gap-4 lg:grid-cols-2">{groups.map(([name, value]) => { const rows = Array.isArray(value) ? value as Record<string, unknown>[] : []; return <section key={name} className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">{name}</h4>{rows.length ? <div className="mt-2 divide-y divide-stone-100">{rows.map((row, index) => <div key={String(row["status"] ?? row["type"] ?? row["country"] ?? index)} className="flex justify-between py-2 text-xs"><span>{formatLabel(String(row["status"] ?? row["type"] ?? row["country"] ?? "Other"))}</span><strong>{String(row["count"] ?? 0)}</strong></div>)}</div> : <p className="mt-2 text-xs text-stone-500">No records in this grouping.</p>}</section>; })}</div>
  </div>;
}

function Metric({ label, value }: { label: string; value: unknown }) { return <div className="rounded-lg bg-stone-50 p-4"><div className="text-xs text-stone-500">{label}</div><div className="mt-2 break-words text-lg font-semibold">{value === undefined || value === null ? "—" : typeof value === "number" ? value.toLocaleString() : String(value)}</div></div>; }

function SettingsView({ entries, onSave }: { entries: Entry[]; onSave: (key: string, value: string) => Promise<void> }) {
  const [values, setValues] = useState<Record<string, string>>({});
  if (!entries.length) return <EmptyState title="No stored platform settings" description="Runtime credentials remain in deployment configuration. No editable settings have been stored in the database." />;
  return <div className="divide-y divide-stone-100">{entries.map((entry) => { const key = String(entry["key"]); const current = values[key] ?? String(entry["value"] ?? ""); return <div key={entry.id} className="flex flex-wrap items-center gap-3 px-5 py-3"><div className="min-w-48 flex-1"><div className="font-mono text-xs font-semibold">{key}</div><div className="text-[11px] text-stone-500">Updated {entry["updatedAt"] ? formatDate(String(entry["updatedAt"])) : "—"}</div></div><input value={current} onChange={(event) => setValues((previous) => ({ ...previous, [key]: event.target.value }))} className="h-9 min-w-56 flex-1 rounded-lg border border-stone-200 px-3 text-sm" /><button type="button" disabled={current === String(entry["value"] ?? "")} onClick={() => void onSave(key, current)} className="h-9 rounded-lg border border-stone-200 px-3 text-xs font-semibold disabled:opacity-40">Save</button></div>; })}</div>;
}

function IntegrationsView({ data }: { data: Record<string, unknown> }) {
  const items = Array.isArray(data["items"]) ? data["items"] as Entry[] : [];
  const features = data["features"] as Record<string, unknown> | undefined;
  return <div className="space-y-4 p-4"><p className="text-xs text-stone-500">Only connection state and non-secret configuration details are shown. Credentials are never returned by this endpoint.</p>{items.length ? <div className="grid gap-3 md:grid-cols-2">{items.map((item) => <div key={item.id} className="rounded-lg border border-stone-200 p-4"><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{String(item["name"] ?? item.id)}</h4><StatusBadge status={item["configured"] ? "CONFIGURED" : item["enabled"] ? "INCOMPLETE" : "DISABLED"} /></div><p className="mt-1 text-xs text-stone-500">{String(item["category"] ?? "Integration")}</p><dl className="mt-3 grid grid-cols-2 gap-2 text-xs">{Object.entries(item).filter(([key]) => !["id", "name", "category", "configured", "enabled"].includes(key) && !/secret|token|password|key/i.test(key)).map(([key, value]) => <div key={key}><dt className="text-stone-400">{formatLabel(key)}</dt><dd className="mt-0.5">{typeof value === "boolean" ? value ? "Yes" : "No" : String(value ?? "—")}</dd></div>)}</dl></div>)}</div> : <EmptyState title="No integration status" />}{features && <div className="rounded-lg bg-stone-50 p-4 text-xs text-stone-600">Runtime feature flags: {Object.entries(features).map(([key, value]) => `${formatLabel(key)}: ${String(value)}`).join(" · ")}</div>}</div>;
}

function HealthView({ data }: { data: Record<string, unknown> }) {
  const database = data["database"] as Record<string, unknown> | undefined;
  const processInfo = data["process"] as Record<string, unknown> | undefined;
  const metrics = data["metrics"] as Record<string, unknown> | undefined;
  return <div className="space-y-4 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-sm font-semibold">Live API health check</h4><p className="text-xs text-stone-500">Checked {data["checkedAt"] ? formatDate(String(data["checkedAt"])) : "—"}</p></div><StatusBadge status={String(data["status"] ?? "UNKNOWN")} /></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Database" value={database?.["healthy"] ? `Healthy · ${String(database["latencyMs"])} ms` : "Unavailable"} /><Metric label="Uptime" value={formatUptime(Number(data["uptimeSeconds"] ?? 0))} /><Metric label="Runtime" value={processInfo?.["nodeVersion"] ?? "—"} /><Metric label="Heap usage" value={`${String(processInfo?.["heapUsedMb"] ?? "—")} MB`} /></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(metrics ?? {}).map(([key, value]) => <Metric key={key} label={formatLabel(key)} value={value} />)}</div></div>;
}
