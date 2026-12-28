import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  FilterTabs,
  LoadingState,
  Pagination,
  Panel,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from "./AdminUI";
import { formatDateTime, formatLabel, formatMinor } from "./format";
import type { PageResult } from "./types";

type FinanceTab = "payments" | "payouts" | "refunds" | "ledger" | "commissions" | "reconciliation";
type FinanceRecord = Record<string, unknown> & { id: string; status?: string; currency?: string; amountMinorUnits?: string | number; createdAt?: string };

function text(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "—";
}

export function AdminFinanceModule({ permissions, initialTab, initialRecordId }: { permissions: string[]; initialTab?: string | undefined; initialRecordId?: string | null }) {
  const validInitialTab = (value?: string): FinanceTab => ["payments", "payouts", "refunds", "ledger", "commissions", "reconciliation"].includes(value ?? "") ? value as FinanceTab : "payments";
  const [tab, setTab] = useState<FinanceTab>(() => validInitialTab(initialTab));
  const [status, setStatus] = useState("");
  const [currency, setCurrency] = useState("");
  const [search, setSearch] = useState(initialRecordId ?? "");
  const [page, setPage] = useState(1);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [commissionName, setCommissionName] = useState("");
  const [commissionRate, setCommissionRate] = useState("500");
  const [decision, setDecision] = useState<{ id: string; type: "payout" | "refund"; action: string } | null>(null);
  const client = useQueryClient();
  useEffect(() => {
    if (initialTab) setTab(validInitialTab(initialTab));
    if (initialRecordId) {
      setSearch(initialRecordId);
      setPage(1);
      if (validInitialTab(initialTab) === "payments") setSelectedPaymentId(initialRecordId);
    }
  }, [initialTab, initialRecordId]);
  const canPayout = permissions.includes("*") || permissions.includes("payouts.manage");
  const canRefund = permissions.includes("*") || permissions.includes("refunds.manage");
  const canCommissions = permissions.includes("*") || permissions.includes("commissions.manage");

  const query = useQuery({
    queryKey: ["admin-finance", tab, page, status, currency, search],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (status) qs.set("status", status);
      if (currency) qs.set("currency", currency.trim().toUpperCase());
      if (search) qs.set("q", search);
      if (tab === "commissions") return apiRequest<{ items: FinanceRecord[] }>("/admin/commissions");
      if (tab === "reconciliation") return apiRequest<Record<string, unknown>>("/admin/reconciliation");
      const endpoint = tab === "ledger" ? "/admin/ledger" : `/admin/${tab}`;
      return apiRequest<PageResult<FinanceRecord> & { scope?: string }>(`${endpoint}?${qs}`);
    },
  });
  const paymentDetail = useQuery({
    queryKey: ["admin-payment-detail", selectedPaymentId],
    queryFn: () => apiRequest<FinanceRecord>(`/admin/payments/${encodeURIComponent(selectedPaymentId!)}`),
    enabled: tab === "payments" && !!selectedPaymentId,
  });

  async function applyDecision(reason: string) {
    if (!decision) return;
    try {
      await apiRequest(`/admin/${decision.type === "payout" ? "payouts" : "refunds"}/${encodeURIComponent(decision.id)}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ action: decision.action, ...(reason.trim() ? { notes: reason.trim(), reason: reason.trim() } : {}) }),
      });
      toast.success(`${formatLabel(decision.type)} ${formatLabel(decision.action).toLowerCase()} recorded.`);
      setDecision(null);
      await client.invalidateQueries({ queryKey: ["admin-finance"] });
      await client.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  function switchTab(value: string) {
    setTab(value as FinanceTab);
    setPage(1);
    setStatus("");
    setSearch("");
  }

  const pageData = tab !== "commissions" && tab !== "reconciliation" && query.data && "items" in query.data ? query.data as PageResult<FinanceRecord> : undefined;
  const rows = pageData?.items ?? (tab === "commissions" && query.data && "items" in query.data ? (query.data.items as FinanceRecord[]) : []);
  const title: Record<FinanceTab, string> = {
    payments: "Payments", payouts: "Seller payouts", refunds: "Refunds", ledger: "Auditable ledger", commissions: "Commissions & fees", reconciliation: "Reconciliation",
  };

  return (
    <div>
      <SectionHeader eyebrow="Finance & Governance" title="Financial operations" description="Review provider payments, seller settlements, refunds, immutable ledger entries, commission rules, and reconciliation signals." />
      <div className="mb-4 overflow-x-auto">
        <FilterTabs value={tab} onChange={switchTab} tabs={[
          { value: "payments", label: "Payments" }, { value: "payouts", label: "Payouts" }, { value: "refunds", label: "Refunds" },
          { value: "ledger", label: "Ledger" }, { value: "commissions", label: "Commissions" }, { value: "reconciliation", label: "Reconciliation" },
        ]} />
      </div>

      {tab !== "reconciliation" && tab !== "commissions" && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={`Search ${tab}…`} />
          <input aria-label="Currency filter" value={currency} onChange={(event) => { setCurrency(event.target.value); setPage(1); }} placeholder="Currency (e.g. ETB)" maxLength={3} className="h-9 w-40 rounded-lg border border-stone-200 bg-white px-3 text-sm uppercase" />
          {tab !== "ledger" && <select aria-label="Status filter" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm"><option value="">All statuses</option>{(tab === "payments" ? ["PENDING", "SUCCEEDED", "FAILED", "DISPUTED", "REFUNDED"] : tab === "payouts" ? ["PENDING", "APPROVED", "PROCESSING", "SUCCEEDED", "FAILED", "CANCELLED"] : ["PENDING", "APPROVED", "PROCESSING", "SUCCEEDED", "FAILED", "REJECTED"]).map((value) => <option key={value}>{value}</option>)}</select>}
        </div>
      )}

      {tab === "commissions" && canCommissions && <Panel className="mb-4" title="Create commission rule" description="Rates are stored in basis points. New rules are audited by the backend.">
        <form onSubmit={async (event) => { event.preventDefault(); try { await apiRequest("/admin/commissions", { method: "POST", body: JSON.stringify({ name: commissionName.trim(), rateBps: Number(commissionRate) }) }); setCommissionName(""); toast.success("Commission rule created."); await client.invalidateQueries({ queryKey: ["admin-finance"] }); } catch (error) { toast.error((error as Error).message); } }} className="flex flex-wrap items-end gap-3 p-4">
          <label className="min-w-56 flex-1 text-xs font-medium text-stone-600">Rule name<input required minLength={2} maxLength={120} value={commissionName} onChange={(event) => setCommissionName(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-stone-200 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-stone-600">Rate (basis points)<input required type="number" min={0} max={5000} value={commissionRate} onChange={(event) => setCommissionRate(event.target.value)} className="mt-1 h-9 w-44 rounded-lg border border-stone-200 px-3 text-sm" /></label>
          <button type="submit" className="h-9 rounded-lg bg-[#141311] px-4 text-xs font-semibold text-white">Create rule</button>
        </form>
      </Panel>}

      <Panel title={title[tab]} {...(tab === "ledger" ? { description: "Ledger entries are displayed from stored financial records and cannot be edited here." } : {})}>
        {query.isPending ? <LoadingState /> : query.error ? <ErrorBanner error={query.error} onRetry={() => void query.refetch()} /> : tab === "reconciliation" ? (
          <Reconciliation data={query.data as Record<string, unknown>} />
        ) : !rows.length ? <EmptyState title={`No ${tab} records`} description="No live database records match the current filters." /> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500"><tr>
                  <th className="px-5 py-3">Reference</th><th className="px-5 py-3">Status / type</th><th className="px-5 py-3">Counterparty</th><th className="px-5 py-3 text-right">Amount</th><th className="px-5 py-3">Created</th><th className="px-5 py-3 text-right">Action</th>
                </tr></thead>
                <tbody className="divide-y divide-stone-100">
                  {rows.map((row) => {
                    const seller = row["sellerProfile"] as { businessName?: string } | undefined;
                    const order = row["order"] as { buyer?: { displayName?: string } } | undefined;
                    const counterparty = seller?.businessName ?? order?.buyer?.displayName ?? text(row["accountReference"] ?? row["reference"] ?? row["description"]);
                    const actionSet = tab === "payouts" && canPayout ? (row.status === "PENDING" ? ["approve", "fail", "cancel"] : row.status === "APPROVED" ? ["process", "succeed", "fail", "cancel"] : row.status === "PROCESSING" ? ["succeed", "fail"] : [])
                      : tab === "refunds" && canRefund ? (row.status === "PENDING" ? ["approve", "reject"] : row.status === "APPROVED" ? ["process"] : row.status === "PROCESSING" ? ["succeed", "fail"] : []) : [];
                    const amount = row.amountMinorUnits ?? row["totalMinorUnits"] ?? row["commissionMinorUnits"] ?? row["sellerEarningsMinorUnits"];
                    return <tr key={row.id} className="hover:bg-stone-50/70">
                      <td className="px-5 py-3"><div className="font-mono text-xs font-medium">{row.id}</div><div className="mt-1 max-w-[220px] truncate text-[11px] text-stone-400">{text(row["provider"] ?? row["entryType"] ?? row["name"] ?? row["internalReference"])}</div></td>
                      <td className="px-5 py-3"><StatusBadge status={text(row.status ?? row["entryType"] ?? (row["isActive"] ? "ACTIVE" : "INACTIVE"))} /></td>
                      <td className="px-5 py-3 text-xs text-stone-600">{counterparty}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{amount === undefined ? "—" : formatMinor(String(amount), text(row.currency))}</td>
                      <td className="px-5 py-3 text-xs text-stone-500">{row.createdAt ? formatDateTime(String(row.createdAt)) : "—"}</td>
                      <td className="px-5 py-3 text-right">{tab === "payments" ? <button type="button" onClick={() => setSelectedPaymentId(row.id)} className="rounded-md border border-stone-200 px-3 py-1.5 text-xs">Details</button> : actionSet.length ? <select aria-label={`Action for ${row.id}`} value="" onChange={(event) => event.target.value && setDecision({ id: row.id, type: tab as "payout" | "refund", action: event.target.value })} className="h-8 rounded-md border border-stone-200 bg-white px-2 text-xs"><option value="">Choose action…</option>{actionSet.map((action) => <option key={action} value={action}>{formatLabel(action)}</option>)}</select> : <span className="text-xs text-stone-400">{tab === "commissions" && canCommissions ? <button type="button" onClick={async () => { try { await apiRequest(`/admin/commissions/${encodeURIComponent(row.id)}`, { method: "PATCH", body: JSON.stringify({ isActive: !row["isActive"] }) }); await client.invalidateQueries({ queryKey: ["admin-finance"] }); toast.success("Commission rule updated."); } catch (error) { toast.error((error as Error).message); } }} className="rounded-md border border-stone-200 px-2.5 py-1.5 text-xs text-stone-700">{row["isActive"] ? "Disable" : "Enable"}</button> : "—"}</span>}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
            {pageData && <Pagination page={pageData.page} totalPages={pageData.totalPages} total={pageData.total} onPageChange={setPage} />}
          </>
        )}
      </Panel>
      {selectedPaymentId && tab === "payments" && <Panel className="mt-4" title={`Payment ${selectedPaymentId}`} description="Provider events and refund history returned by the protected finance API.">
        {paymentDetail.isPending ? <LoadingState /> : paymentDetail.error ? <ErrorBanner error={paymentDetail.error} onRetry={() => void paymentDetail.refetch()} /> : paymentDetail.data ? <PaymentDetail data={paymentDetail.data} onClose={() => setSelectedPaymentId(null)} /> : <EmptyState title="Payment details unavailable" />}
      </Panel>}
      <ConfirmDialog
        open={!!decision}
        title={`${formatLabel(decision?.action ?? "Confirm")} ${formatLabel(decision?.type ?? "")}?`}
        description="This financial decision is processed by the backend in a database transaction and written to the audit log."
        confirmLabel={formatLabel(decision?.action ?? "Confirm")}
        destructive={["reject", "fail", "cancel"].includes(decision?.action ?? "")}
        requireReason={["reject", "fail", "cancel"].includes(decision?.action ?? "")}
        onCancel={() => setDecision(null)}
        onConfirm={(reason) => void applyDecision(reason)}
      />
    </div>
  );
}

function PaymentDetail({ data, onClose }: { data: FinanceRecord; onClose: () => void }) {
  const order = data["order"] as Record<string, unknown> | undefined;
  const events = Array.isArray(data["events"]) ? data["events"] as Record<string, unknown>[] : [];
  const refunds = Array.isArray(data["refunds"]) ? data["refunds"] as Record<string, unknown>[] : [];
  return <div className="space-y-4 p-4"><div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-md border border-stone-200 px-3 py-1.5 text-xs">Close</button></div><dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Provider", data["provider"]], ["Status", data.status], ["Reference", data["internalReference"]], ["Buyer", ((order?.["buyer"] as Record<string, unknown> | undefined)?.["displayName"]) ]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-stone-50 p-3"><dt className="text-[11px] text-stone-500">{String(label)}</dt><dd className="mt-1 text-sm font-medium">{String(value ?? "—")}</dd></div>)}</dl><div className="grid gap-4 lg:grid-cols-2"><section className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">Provider events</h4>{events.length ? events.map((event) => <p key={String(event["id"])} className="border-t py-2 text-xs">{String(event["createdAt"] ?? "—")} · {String(event["status"] ?? event["eventType"] ?? "Event")}</p>) : <p className="mt-2 text-xs text-stone-500">No provider events.</p>}</section><section className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">Refund history</h4>{refunds.length ? refunds.map((refund) => <p key={String(refund["id"])} className="border-t py-2 text-xs">{String(refund["createdAt"] ?? "—")} · {String(refund["status"] ?? "—")} · {formatMinor(String(refund["amountMinorUnits"] ?? ""), String(refund["currency"] ?? "USD"))}</p>) : <p className="mt-2 text-xs text-stone-500">No refunds linked to this payment.</p>}</section></div></div>;
}

function Reconciliation({ data }: { data: Record<string, unknown> }) {
  const currencies = Array.isArray(data["byCurrency"]) ? data["byCurrency"] as Record<string, unknown>[] : [];
  const unprocessedEvents = Array.isArray(data["unprocessedEvents"]) ? data["unprocessedEvents"] as Record<string, unknown>[] : [];
  const disputedPayments = Array.isArray(data["disputedPayments"]) ? data["disputedPayments"] as Record<string, unknown>[] : [];
  return (
    <div className="space-y-5 p-4">
      {currencies.length === 0 ? <EmptyState title="No reconciliation totals" description="No settled financial records exist yet." /> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-stone-50 text-[11px] uppercase text-stone-500"><tr><th className="px-4 py-3">Currency</th><th className="px-4 py-3">Payments</th><th className="px-4 py-3">Seller orders</th><th className="px-4 py-3">Refunds</th><th className="px-4 py-3">Payouts</th><th className="px-4 py-3">Payment variance</th><th className="px-4 py-3">Payout variance</th></tr></thead><tbody className="divide-y divide-stone-100">{currencies.map((row) => <tr key={text(row["currency"])}><td className="px-4 py-3 font-semibold">{text(row["currency"])}</td>{["paymentsSucceededMinorUnits", "sellerOrdersTotalMinorUnits", "refundsSucceededMinorUnits", "payoutsSettledMinorUnits", "paymentVsOrderVarianceMinorUnits", "payoutVsLedgerVarianceMinorUnits"].map((key) => <td key={key} className="px-4 py-3 tabular-nums">{formatMinor(text(row[key]), text(row["currency"]))}</td>)}</tr>)}</tbody></table></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">Unprocessed provider events</h4>{unprocessedEvents.length ? <ul className="mt-3 divide-y divide-stone-100">{unprocessedEvents.map((row) => <li key={text(row["id"])} className="flex justify-between gap-3 py-2 text-xs"><span className="font-mono">{text(row["paymentId"])}</span><span>{text(row["createdAt"])}</span><StatusBadge status="PENDING" /></li>)}</ul> : <p className="mt-3 text-xs text-stone-500">No unprocessed payment events.</p>}</section>
        <section className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">Disputed payments</h4>{disputedPayments.length ? <ul className="mt-3 divide-y divide-stone-100">{disputedPayments.map((row) => <li key={text(row["id"])} className="flex justify-between gap-3 py-2 text-xs"><span className="font-mono">{text(row["id"])}</span><span>{formatMinor(text(row["amountMinorUnits"]), text(row["currency"]))}</span><StatusBadge status="DISPUTED" /></li>)}</ul> : <p className="mt-3 text-xs text-stone-500">No disputed payments.</p>}</section>
      </div>
    </div>
  );
}
