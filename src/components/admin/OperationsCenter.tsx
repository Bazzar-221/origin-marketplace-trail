import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, Clock3, RefreshCw, ShieldAlert, Store, Truck, Wallet, ClipboardList } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api-client";
import { EmptyState, ErrorBanner, KpiCard, LoadingState, Pagination, Panel, SearchBar, SectionHeader, StatusBadge } from "./AdminUI";
import { formatDateTime, formatLabel } from "./format";
import type { AdminSection, OpsCenterData, OpsQueueItem } from "./types";

const categoryOptions: { value: string; label: string }[] = [
  { value: "", label: "All categories" },
  { value: "VERIFICATION", label: "Verification" },
  { value: "PRODUCT_REVIEW", label: "Product review" },
  { value: "ORDERS_LOGISTICS", label: "Orders and logistics" },
  { value: "FINANCE", label: "Finance" },
  { value: "SUPPORT_DISPUTES", label: "Support and disputes" },
];

export function OperationsCenter({
  onNavigate,
}: {
  onNavigate: (section: AdminSection, recordId?: string, targetTab?: string) => void;
}) {
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const query = useQuery({
    queryKey: ["admin-ops-center", category, priority, status, search, page, sortDir],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "20", sortBy: "priority", sortDir });
      if (category) params.set("category", category);
      if (priority) params.set("priority", priority);
      if (status) params.set("status", status);
      if (search.trim()) params.set("q", search.trim());
      return apiRequest<OpsCenterData>(`/admin/operations-center?${params.toString()}`);
    },
  });

  function resetPage(action: () => void) {
    action();
    setPage(1);
  }

  const data = query.data;
  const apiMissing = query.error instanceof ApiError && query.error.status === 404;
  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const visibleItems = data?.items ?? [];

  return (
    <div>
      <SectionHeader
        eyebrow="Centralized Queue"
        title="Marketplace Operations Center"
        description="Live tasks from seller verification, catalog review, fulfillment, finance, and support records."
        actions={<button type="button" onClick={() => void query.refetch()} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50"><RefreshCw size={13} /> Refresh</button>}
      />

      {query.isPending ? <Panel><LoadingState label="Loading live operational tasks…" /></Panel> : query.error ? (
        apiMissing ? <Panel><div role="alert" className="m-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><h3 className="font-semibold">Operations Center API unavailable</h3><p className="mt-1 text-xs leading-5">The API process on port 3008 does not expose this route. Restart the NestJS backend from this checkout so it loads the registered operations-center controller.</p></div></Panel>
          : forbidden ? <Panel><div role="alert" className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><h3 className="font-semibold">Permission denied</h3><p className="mt-1 text-xs">Your staff role does not have access to the Operations Center.</p></div></Panel>
            : <Panel><ErrorBanner error={query.error} onRetry={() => void query.refetch()} /></Panel>
      ) : data && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Open tasks" value={data.summary.totalOpenTasks} sub="Visible tasks for your permissions" icon={ClipboardList} accent="gold" />
            <KpiCard label="High priority" value={data.summary.highPriority} sub="Grounded in age, delivery status, or ticket priority" icon={ShieldAlert} accent={data.summary.highPriority ? "danger" : "success"} />
            <KpiCard label="Pending verification" value={data.summary.pendingVerifications} sub="Seller and business profiles" icon={Store} />
            <KpiCard label="Product reviews" value={data.summary.pendingProductReviews} sub="Products awaiting moderation" icon={Activity} />
            <KpiCard label="Shipment exceptions" value={data.summary.shipmentExceptions} sub="Delayed or failed deliveries" icon={Truck} accent={data.summary.shipmentExceptions ? "danger" : "default"} />
            <KpiCard label="Financial actions" value={data.summary.pendingFinancialActions} sub="Refunds, payouts, failed and unreconciled payments" icon={Wallet} />
            <KpiCard label="Unassigned tickets" value={data.summary.unassignedSupportTickets} sub="Open support work without an assignee" icon={Clock3} />
            <KpiCard label="High / medium / low" value={`${data.summary.byPriority.HIGH ?? 0} / ${data.summary.byPriority.MEDIUM ?? 0} / ${data.summary.byPriority.LOW ?? 0}`} sub="Across accessible live tasks" icon={AlertTriangle} />
          </div>

          <Panel title="Actionable tasks" description="Open a task in its existing admin workflow. Sensitive payment and customer details are not shown here.">
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
              <SearchBar value={search} onChange={(value) => resetPage(() => setSearch(value))} placeholder="Search task, record, or seller…" />
              <select aria-label="Task category" value={category} onChange={(event) => resetPage(() => setCategory(event.target.value))} className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700">{categoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
              <select aria-label="Task priority" value={priority} onChange={(event) => resetPage(() => setPriority(event.target.value))} className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700"><option value="">All priorities</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select>
              <input aria-label="Task status" value={status} onChange={(event) => resetPage(() => setStatus(event.target.value))} placeholder="Status" className="h-9 w-32 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700" />
              <button type="button" onClick={() => setSortDir((current) => current === "asc" ? "desc" : "asc")} className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700">Priority {sortDir === "asc" ? "High first" : "Low first"}</button>
            </div>
            {visibleItems.length === 0 ? <EmptyState title="No operational tasks" description="No live database records match these filters." /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="bg-stone-50 text-[10px] uppercase tracking-wide text-stone-500"><tr><th className="px-4 py-3 font-semibold">Task</th><th className="px-3 py-3 font-semibold">Category</th><th className="px-3 py-3 font-semibold">Related user / order</th><th className="px-3 py-3 font-semibold">Priority</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 font-semibold">Assigned staff</th><th className="px-3 py-3 font-semibold">Updated</th><th className="px-4 py-3 text-right font-semibold">Action</th></tr></thead>
                  <tbody className="divide-y divide-stone-100">
                    {visibleItems.map((item: OpsQueueItem) => <tr key={item.id} className="hover:bg-stone-50/80">
                      <td className="max-w-[320px] px-4 py-3"><div className="truncate font-semibold text-stone-900">{item.title}</div><div className="mt-1 truncate text-stone-500">{item.description}</div></td>
                      <td className="px-3 py-3 text-stone-600">{categoryOptions.find((option) => option.value === item.category)?.label ?? formatLabel(item.category)}</td>
                      <td className="px-3 py-3 text-stone-600">{item.relatedParty ?? "—"}</td>
                      <td className="px-3 py-3"><StatusBadge status={item.priority} /></td>
                      <td className="px-3 py-3"><StatusBadge status={item.status} /></td>
                      <td className="px-3 py-3 text-stone-500">{item.assignedStaff ?? "Unassigned"}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-stone-500">{formatDateTime(item.updatedAt)}</td>
                      <td className="px-4 py-3 text-right"><button type="button" onClick={() => onNavigate(item.targetSection, item.targetRecordId, item.targetTab)} className="rounded-lg bg-[#141311] px-3 py-2 text-[11px] font-semibold text-white hover:bg-stone-800">Open workflow</button></td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
          </Panel>
        </div>
      )}
    </div>
  );
}
