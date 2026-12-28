import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import { ConfirmDialog, EmptyState, ErrorBanner, FilterTabs, LoadingState, Pagination, Panel, SearchBar, SectionHeader, StatusBadge } from "./AdminUI";
import { formatDateTime, formatLabel } from "./format";
import type { PageResult } from "./types";

type TradeTab = "wholesale" | "authenticity" | "disputes" | "shipments" | "documents" | "support";
type Row = Record<string, unknown> & { id: string; status?: string; createdAt?: string };
const txt = (value: unknown) => value === null || value === undefined || value === "" ? "—" : typeof value === "string" || typeof value === "number" ? String(value) : "—";

export function AdminTradeModule({ permissions, canSupportWrite, initialTab, initialRecordId }: { permissions: string[]; canSupportWrite: boolean; initialTab?: string | undefined; initialRecordId?: string | null }) {
  const tabs: { id: TradeTab; label: string; permission: string }[] = [
    { id: "wholesale", label: "Wholesale & RFQs", permission: "wholesale:read" },
    { id: "authenticity", label: "Origin & authenticity", permission: "content.manage" },
    { id: "disputes", label: "Disputes & claims", permission: "disputes.manage" },
    { id: "shipments", label: "Shipping & logistics", permission: "logistics.manage" },
    { id: "documents", label: "Trade documents", permission: "logistics.manage" },
    { id: "support", label: "Support inbox", permission: "support:read" },
  ];
  const visible = tabs.filter((tab) => permissions.includes("*") || permissions.includes(tab.permission));
  const validInitialTab = (value?: string): TradeTab => tabs.some((item) => item.id === value) ? value as TradeTab : visible[0]?.id ?? "wholesale";
  const [tab, setTab] = useState<TradeTab>(() => validInitialTab(initialTab));
  const [search, setSearch] = useState(initialRecordId ?? "");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialRecordId ?? null);
  const [verifyId, setVerifyId] = useState("");
  const [confirm, setConfirm] = useState<{ id: string; action: string; kind: "shipment" | "document" | "ticket" } | null>(null);
  const [reply, setReply] = useState("");
  const client = useQueryClient();
  useEffect(() => {
    if (initialTab) setTab(validInitialTab(initialTab));
    if (initialRecordId) {
      setSearch(initialRecordId);
      setSelectedId(initialRecordId);
      setPage(1);
    }
  }, [initialTab, initialRecordId]);

  const query = useQuery({
    queryKey: ["admin-trade", tab, page, search, status],
    enabled: visible.some((item) => item.id === tab),
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) qs.set("q", search);
      if (status) qs.set("status", status);
      if (tab === "disputes") return apiRequest<{ disputedPayments: Row[]; disputeTickets: Row[] }>(`/admin/disputes?${qs}`);
      const endpoint = tab === "wholesale" ? "wholesale/rfqs" : tab === "authenticity" ? "certifications" : tab === "shipments" ? "shipments" : tab === "documents" ? "export-documents" : "tickets";
      return apiRequest<PageResult<Row>>(`/admin/${endpoint}?${qs}`);
    },
  });
  const detail = useQuery({
    queryKey: ["admin-trade-detail", tab, selectedId],
    enabled: !!selectedId && ["wholesale", "shipments", "support"].includes(tab),
    queryFn: () => apiRequest<Row>(`/admin/${tab === "wholesale" ? "wholesale/rfqs" : tab === "shipments" ? "shipments" : "tickets"}/${encodeURIComponent(selectedId!)}`),
  });

  async function confirmAction(reason: string) {
    if (!confirm) return;
    try {
      if (confirm.kind === "shipment") await apiRequest(`/admin/shipments/${encodeURIComponent(confirm.id)}`, { method: "PATCH", body: JSON.stringify({ status: confirm.action, description: reason.trim() || undefined }) });
      else if (confirm.kind === "document") await apiRequest(`/admin/export-documents/${encodeURIComponent(confirm.id)}`, { method: "PATCH", body: JSON.stringify({ status: confirm.action, notes: reason.trim() || undefined }) });
      else await apiRequest(`/admin/tickets/${encodeURIComponent(confirm.id)}`, { method: "PATCH", body: JSON.stringify({ status: confirm.action }) });
      toast.success(`${formatLabel(confirm.kind)} updated.`); setConfirm(null); await client.invalidateQueries({ queryKey: ["admin-trade"] }); await client.invalidateQueries({ queryKey: ["admin-trade-detail"] });
    } catch (error) { toast.error((error as Error).message); }
  }

  const pageData = query.data && "items" in query.data ? query.data as PageResult<Row> : null;
  const title: Record<TradeTab, string> = { wholesale: "Wholesale RFQs", authenticity: "Origin records & QR verification", disputes: "Disputes & claims", shipments: "Shipping & logistics", documents: "Trade & export documents", support: "Support inbox" };

  return <div>
    <SectionHeader eyebrow="B2B, Trust & Logistics" title="Trade operations" description="Monitor wholesale inquiries, stored provenance records, shipment progress, export-document workflow status, disputes, and customer support." />
    <div className="mb-4 overflow-x-auto"><FilterTabs value={tab} onChange={(value) => { setTab(value as TradeTab); setPage(1); setSearch(""); setStatus(""); setSelectedId(null); }} tabs={visible.map((item) => ({ value: item.id, label: item.label }))} /></div>
    <div className="mb-4 flex flex-wrap items-center gap-2"><SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={`Search ${tab}…`} />{["shipments", "documents", "support", "wholesale"].includes(tab) && <select aria-label="Status filter" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-sm"><option value="">All statuses</option>{(tab === "support" ? ["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"] : tab === "documents" ? ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"] : tab === "shipments" ? ["PENDING", "COLLECTED", "IN_TRANSIT", "CUSTOMS", "DELIVERED", "RETURNED", "LOST"] : ["OPEN", "QUOTED", "NEGOTIATING", "CONVERTED", "CANCELLED"]).map((value) => <option key={value}>{value}</option>)}</select>}</div>

    {tab === "authenticity" && <Panel className="mb-4" title="Verify a provenance record" description="Lookup checks the supplied ID against stored ProductCertification records. It does not issue a certificate."><form onSubmit={async (event) => { event.preventDefault(); try { const result = await apiRequest<Record<string, unknown>>(`/admin/certifications/verify/${encodeURIComponent(verifyId.trim())}`); toast.success(result["valid"] ? "Stored provenance record found." : "No matching stored record."); } catch (error) { toast.error((error as Error).message); } }} className="flex gap-2 p-4"><input required value={verifyId} onChange={(event) => setVerifyId(event.target.value)} placeholder="Certification record ID" className="h-9 min-w-0 flex-1 rounded-lg border border-stone-200 px-3 text-sm" /><button className="h-9 rounded-lg bg-[#141311] px-4 text-xs font-semibold text-white">Verify database record</button></form></Panel>}

    <Panel title={title[tab]} {...(tab === "documents" ? { description: "Workflow status only. An approved marketplace record is not a government-issued export certificate." } : tab === "authenticity" ? { description: "Existing provenance records from the database; no certifications are generated here." } : {})}>
      {query.isPending ? <LoadingState /> : query.error ? <ErrorBanner error={query.error} onRetry={() => void query.refetch()} /> : tab === "disputes" ? <Disputes data={query.data as { disputedPayments: Row[]; disputeTickets: Row[] }} /> : !pageData?.items.length ? <EmptyState title={`No ${tab} records`} description="No live database records match the current search and filters." /> : <>
        <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-stone-50 text-[11px] uppercase text-stone-500"><tr><th className="px-5 py-3">Record</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Details</th><th className="px-5 py-3">Created</th><th className="px-5 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-stone-100">{pageData.items.map((item) => {
          const product = item["product"] as { name?: string; countryOfOrigin?: string; seller?: { businessName?: string } } | undefined;
          const rfq = item["businessProfile"] as { businessName?: string; country?: string } | undefined;
          const shipment = item["shipment"] as { reference?: string; destinationCountry?: string } | undefined;
          const customer = item["user"] as { email?: string } | undefined;
          const target = tab === "authenticity" ? product?.name : tab === "wholesale" ? rfq?.businessName : tab === "documents" ? shipment?.reference : tab === "support" ? customer?.email : item["trackingNumber"];
          const action = tab === "wholesale" || tab === "support" ? <button type="button" onClick={() => setSelectedId(item.id)} className="rounded-md border border-stone-200 px-3 py-1.5 text-xs">Details</button> : tab === "shipments" ? <select aria-label={`Shipment status for ${item.id}`} value="" onChange={(event) => event.target.value && setConfirm({ id: item.id, kind: "shipment", action: event.target.value })} className="h-8 rounded-md border border-stone-200 px-2 text-xs"><option value="">Update status…</option>{["PENDING", "COLLECTED", "IN_TRANSIT", "CUSTOMS", "DELIVERED", "RETURNED", "LOST"].map((value) => <option key={value}>{value}</option>)}</select> : tab === "documents" ? <select aria-label={`Document status for ${item.id}`} value="" onChange={(event) => event.target.value && setConfirm({ id: item.id, kind: "document", action: event.target.value })} className="h-8 rounded-md border border-stone-200 px-2 text-xs"><option value="">Set workflow status…</option>{["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"].map((value) => <option key={value}>{value}</option>)}</select> : <span className="text-xs text-stone-400">Stored record</span>;
          return <tr key={item.id} className="hover:bg-stone-50/70"><td className="px-5 py-3"><div className="font-mono text-xs font-medium">{item.id}</div><div className="mt-1 text-[11px] text-stone-500">{txt(item["title"] ?? item["subject"] ?? item["reference"] ?? item["name"] ?? item["documentType"])}</div></td><td className="px-5 py-3"><StatusBadge status={item.status ?? "UNKNOWN"} /></td><td className="px-5 py-3 text-xs text-stone-600">{txt(target ?? product?.countryOfOrigin ?? product?.seller?.businessName ?? shipment?.destinationCountry ?? item["priority"] ?? item["trackingNumber"])}</td><td className="px-5 py-3 text-xs text-stone-500">{item.createdAt ? formatDateTime(item.createdAt) : "—"}</td><td className="px-5 py-3 text-right">{action}</td></tr>;
        })}</tbody></table></div><Pagination page={pageData.page} totalPages={pageData.totalPages} total={pageData.total} onPageChange={setPage} />
      </>}
    </Panel>

    {selectedId && tab === "support" && detail.data && <Panel className="mt-4" title={`Ticket ${selectedId}`} description={txt(detail.data["subject"])}><div className="space-y-3 p-4">{(Array.isArray(detail.data["messages"]) ? detail.data["messages"] as Row[] : []).map((message) => <div key={message.id} className="rounded-lg bg-stone-50 p-3"><div className="text-xs font-semibold">{txt((message["author"] as Row | undefined)?.["email"])} · {message["isInternal"] ? "Internal note" : "Reply"}</div><p className="mt-1 whitespace-pre-wrap text-sm">{txt(message["body"])}</p></div>)}{canSupportWrite ? <div className="flex flex-wrap gap-2"><textarea value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply to customer…" className="min-h-20 min-w-64 flex-1 rounded-lg border border-stone-200 p-3 text-sm" /><button type="button" disabled={!reply.trim()} onClick={async () => { try { await apiRequest(`/admin/tickets/${encodeURIComponent(selectedId)}/messages`, { method: "POST", body: JSON.stringify({ body: reply.trim() }) }); setReply(""); toast.success("Reply sent."); await client.invalidateQueries({ queryKey: ["admin-trade-detail"] }); } catch (error) { toast.error((error as Error).message); } }} className="self-end rounded-lg bg-[#141311] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Send reply</button><button type="button" onClick={() => setConfirm({ id: selectedId, kind: "ticket", action: "RESOLVED" })} className="self-end rounded-lg border border-stone-200 px-4 py-2 text-xs">Resolve ticket</button></div> : <p className="text-xs text-stone-500">Your role has read-only access to this conversation.</p>}</div></Panel>}
    {selectedId && tab === "wholesale" && detail.data && <Panel className="mt-4" title={`RFQ ${selectedId}`} description={txt(detail.data["title"])}><div className="grid gap-3 p-4 sm:grid-cols-2"><div><span className="text-xs text-stone-500">Buyer</span><div className="text-sm">{txt(((detail.data["businessProfile"] as Row | undefined)?.["businessName"]))}</div></div><div><span className="text-xs text-stone-500">Status</span><div><StatusBadge status={String(detail.data["status"] ?? "")} /></div></div><div className="sm:col-span-2"><h4 className="mb-2 text-xs font-semibold uppercase text-stone-500">Requested items</h4>{(Array.isArray(detail.data["items"]) ? detail.data["items"] as Row[] : []).map((item) => <div key={item.id} className="flex justify-between border-t py-2 text-sm"><span>{txt(item["productName"] ?? (item["product"] as Row | undefined)?.["name"])} × {txt(item["quantity"])}</span><span className="text-xs text-stone-500">{txt(item["targetPriceMinorUnits"])}</span></div>)}</div></div></Panel>}
    {selectedId && tab === "shipments" && detail.data && <Panel className="mt-4" title={`Shipment ${selectedId}`} description="Tracking history and linked export-document records"><div className="grid gap-3 p-4 sm:grid-cols-2"><div>Tracking: {txt(detail.data["trackingNumber"])}</div><div>Destination: {txt(detail.data["destinationCountry"])}</div><div>Reference: {txt(detail.data["reference"])}</div><div>Seller: {txt(((detail.data["sellerOrder"] as Row | undefined)?.["sellerProfile"] as Row | undefined)?.["businessName"])}</div><div className="sm:col-span-2">{(Array.isArray(detail.data["trackingEvents"]) ? detail.data["trackingEvents"] as Row[] : []).map((event) => <p key={event.id} className="border-t py-2 text-xs">{txt(event["occurredAt"])} · {txt(event["status"])} · {txt(event["description"])}</p>)}</div></div></Panel>}
    <ConfirmDialog open={!!confirm} title={`Update ${formatLabel(confirm?.kind ?? "record")} status?`} description={`Apply ${formatLabel(confirm?.action ?? "update")} to record ${confirm?.id ?? ""}. This change is recorded by the backend.`} confirmLabel="Apply update" destructive={confirm?.action === "REJECTED" || confirm?.action === "LOST"} requireReason={confirm?.action === "REJECTED" || confirm?.action === "LOST"} onCancel={() => setConfirm(null)} onConfirm={(reason) => void confirmAction(reason)} />
  </div>;
}

function Disputes({ data }: { data: { disputedPayments: Row[]; disputeTickets: Row[] } }) {
  const groups = [{ name: "Disputed payments", items: data.disputedPayments }, { name: "Dispute and claim tickets", items: data.disputeTickets }];
  return <div className="grid gap-4 p-4 lg:grid-cols-2">{groups.map((group) => <section key={group.name} className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">{group.name}</h4>{!group.items.length ? <p className="mt-3 text-xs text-stone-500">No open records.</p> : group.items.map((item) => <div key={item.id} className="mt-3 flex items-center justify-between gap-3 border-t pt-3 text-xs"><span><strong className="block font-mono">{item.id}</strong>{txt(item["subject"] ?? item["orderId"])} · {txt(item["status"])}</span><StatusBadge status={String(item["status"] ?? "DISPUTED")} /></div>)}</section>)}</div>;
}
