import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, Eye, FileText, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import {
  ConfirmDialog,
  DetailDrawer,
  EmptyState,
  ErrorBanner,
  Field,
  FilterTabs,
  LoadingState,
  Pagination,
  Panel,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from "./AdminUI";
import {
  formatBps,
  formatDate,
  formatDateTime,
  formatLabel,
  formatMinor,
} from "./format";
import type { PageResult } from "./types";

type UserRow = {
  id: string;
  email: string;
  roles: string[];
  status: string;
  emailVerified: boolean;
  createdAt: string;
  buyerProfile?: { displayName: string; country: string; buyerType: string } | null;
  sellerProfile?: { id: string; businessName: string; sellerType: string; verificationStatus: string; isActive: boolean } | null;
  staffProfile?: { id: string; fullName: string; isActive: boolean; mfaEnabled: boolean } | null;
};

type UserDetail = UserRow & {
  buyerProfile?: {
    displayName: string;
    phone?: string | null;
    country: string;
    buyerType: string;
    businessProfile?: { id: string; businessName: string; country: string; verificationStatus: string; registrationNumber?: string | null } | null;
    orders: { id: string; status: string; currency: string; totalMinorUnits: string; placedAt: string }[];
  } | null;
  sellerProfile?: {
    id: string;
    businessName: string;
    sellerType: string;
    country: string;
    region?: string | null;
    city?: string | null;
    verificationStatus: string;
    isActive: boolean;
    commissionRateBps: number;
    _count: { products: number; sellerOrders: number; payouts: number };
  } | null;
  auditLogs: { id: string; action: string; resource: string; resourceId?: string | null; createdAt: string }[];
};

export function UsersModule({ initialRecordId, canManage = true }: { initialRecordId?: string | null; canManage?: boolean }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialRecordId ?? null);
  const [confirmAction, setConfirmAction] = useState<{ id: string; email: string; nextStatus: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-users", page, search, role, status],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) qs.set("q", search);
      if (role) qs.set("role", role);
      if (status) qs.set("status", status);
      return apiRequest<PageResult<UserRow>>(`/admin/users?${qs}`);
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin-user-detail", selectedId],
    queryFn: () => apiRequest<UserDetail>(`/admin/users/${encodeURIComponent(selectedId!)}`),
    enabled: !!selectedId,
  });

  async function applyStatus(reason: string) {
    if (!confirmAction) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/users/${encodeURIComponent(confirmAction.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: confirmAction.nextStatus, reason: reason || undefined }),
      });
      toast.success(`Account updated to ${formatLabel(confirmAction.nextStatus)}.`);
      setConfirmAction(null);
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      await client.invalidateQueries({ queryKey: ["admin-user-detail"] });
      await client.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <SectionHeader
        eyebrow="Marketplace Management"
        title="Users & Accounts"
        description="Search, inspect, and govern buyers, wholesale buyers, Ethiopian artisans, suppliers, and staff accounts."
        actions={
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        }
      />

      <Panel
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search email, name, ID…" />
            <select
              value={role}
              onChange={(e) => { setRole(e.target.value); setPage(1); }}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700"
            >
              <option value="">All roles</option>
              <option value="BUYER">Buyers</option>
              <option value="SELLER">Sellers</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="PLATFORM_ADMIN">Platform Admin</option>
              <option value="FINANCE_MANAGER">Finance Manager</option>
              <option value="LOGISTICS_MANAGER">Logistics Manager</option>
              <option value="SUPPORT_AGENT">Support Agent</option>
            </select>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs text-stone-700"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_VERIFICATION">Pending verification</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        }
      >
        {query.isPending ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data?.items.length ? (
          <EmptyState title="No users match this filter" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Account</th>
                    <th className="px-5 py-3">Roles</th>
                    <th className="px-5 py-3">Profile</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Joined</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {query.data.items.map((u) => {
                    const isSuperAdmin = u.roles.includes("SUPER_ADMIN");
                    const profileLabel = u.sellerProfile?.businessName
                      ?? u.buyerProfile?.displayName
                      ?? u.staffProfile?.fullName
                      ?? "—";
                    return (
                      <tr key={u.id} className="hover:bg-stone-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#141311]">{u.email}</div>
                          <div className="font-mono text-[11px] text-stone-400">{u.id}</div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-stone-700">
                          {u.roles.map(formatLabel).join(", ")}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-stone-600">
                          <div>{profileLabel}</div>
                          {u.sellerProfile && <div className="text-[11px] text-stone-400">{formatLabel(u.sellerProfile.sellerType)}</div>}
                          {u.buyerProfile?.buyerType === "BUSINESS" && <div className="text-[11px] text-[#9a6f20]">Wholesale Buyer</div>}
                        </td>
                        <td className="px-5 py-3.5"><StatusBadge status={u.status} /></td>
                        <td className="px-5 py-3.5 text-xs">
                          {u.emailVerified ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 size={13} /> Verified</span>
                          ) : (
                            <span className="text-amber-700">Unverified</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-stone-500">{formatDate(u.createdAt)}</td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedId(u.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                            >
                              <Eye size={13} /> View
                            </button>
                            {canManage && !isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => setConfirmAction({
                                  id: u.id,
                                  email: u.email,
                                  nextStatus: u.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED",
                                })}
                                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                                  u.status === "SUSPENDED"
                                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                    : "border border-rose-200 text-rose-700 hover:bg-rose-50"
                                }`}
                              >
                                {u.status === "SUSPENDED" ? "Reactivate" : "Suspend"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={query.data.totalPages} total={query.data.total} onPageChange={setPage} />
          </>
        )}
      </Panel>

      <DetailDrawer
        open={!!selectedId}
        title={detailQuery.data?.email ?? "User details"}
        subtitle={selectedId ?? undefined}
        onClose={() => setSelectedId(null)}
        footer={
          canManage && detailQuery.data && !detailQuery.data.roles.includes("SUPER_ADMIN") ? (
            <button
              type="button"
              onClick={() => setConfirmAction({
                id: detailQuery.data!.id,
                email: detailQuery.data!.email,
                nextStatus: detailQuery.data!.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED",
              })}
              className={`rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                detailQuery.data.status === "SUSPENDED" ? "bg-emerald-600" : "bg-rose-600"
              }`}
            >
              {detailQuery.data.status === "SUSPENDED" ? "Reactivate account" : "Suspend account"}
            </button>
          ) : undefined
        }
      >
        {detailQuery.isPending ? (
          <LoadingState />
        ) : detailQuery.error ? (
          <ErrorBanner error={detailQuery.error} />
        ) : detailQuery.data && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-stone-100 bg-stone-50 p-4">
              <Field label="Status" value={<StatusBadge status={detailQuery.data.status} />} />
              <Field label="Email verified" value={detailQuery.data.emailVerified ? "Yes" : "No"} />
              <Field label="Roles" value={detailQuery.data.roles.map(formatLabel).join(", ")} />
              <Field label="Registered" value={formatDateTime(detailQuery.data.createdAt)} />
            </dl>
            {detailQuery.data.sellerProfile && (
              <div className="rounded-xl border border-stone-200 p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Seller Profile</h4>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <Field label="Business" value={detailQuery.data.sellerProfile.businessName} />
                  <Field label="Type" value={formatLabel(detailQuery.data.sellerProfile.sellerType)} />
                  <Field label="Verification" value={<StatusBadge status={detailQuery.data.sellerProfile.verificationStatus} />} />
                  <Field label="Commission" value={formatBps(detailQuery.data.sellerProfile.commissionRateBps)} />
                  <Field label="Location" value={`${detailQuery.data.sellerProfile.city ?? ""} ${detailQuery.data.sellerProfile.country}`} />
                  <Field label="Products / Orders" value={`${detailQuery.data.sellerProfile._count.products} / ${detailQuery.data.sellerProfile._count.sellerOrders}`} />
                </dl>
              </div>
            )}
            {detailQuery.data.buyerProfile && (
              <div className="rounded-xl border border-stone-200 p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Buyer Profile</h4>
                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <Field label="Display Name" value={detailQuery.data.buyerProfile.displayName} />
                  <Field label="Type" value={formatLabel(detailQuery.data.buyerProfile.buyerType)} />
                  <Field label="Country" value={detailQuery.data.buyerProfile.country} />
                  <Field label="Phone" value={detailQuery.data.buyerProfile.phone ?? "—"} />
                </dl>
                {detailQuery.data.buyerProfile.orders.length > 0 && (
                  <div className="mt-4 divide-y divide-stone-100 rounded-lg border border-stone-100">
                    {detailQuery.data.buyerProfile.orders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-mono text-stone-500">{o.id.slice(0, 12)}…</span>
                        <StatusBadge status={o.status} />
                        <span className="font-semibold tabular-nums">{formatMinor(o.totalMinorUnits, o.currency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {detailQuery.data.auditLogs.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Recent Activity</h4>
                <div className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200">
                  {detailQuery.data.auditLogs.map((a) => (
                    <div key={a.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="font-medium text-stone-800">{formatLabel(a.action)}</span>
                      <span className="text-stone-400">{formatDateTime(a.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.nextStatus === "SUSPENDED" ? "Suspend account?" : "Reactivate account?"}
        description={
          confirmAction?.nextStatus === "SUSPENDED"
            ? `Suspending ${confirmAction.email} immediately revokes all active sessions and prevents login.`
            : `Reactivating ${confirmAction?.email} restores marketplace access.`
        }
        confirmLabel={confirmAction?.nextStatus === "SUSPENDED" ? "Suspend account" : "Reactivate"}
        destructive={confirmAction?.nextStatus === "SUSPENDED"}
        requireReason={confirmAction?.nextStatus === "SUSPENDED"}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={(reason) => void applyStatus(reason)}
      />
    </div>
  );
}

type SellerRow = {
  id: string;
  businessName: string;
  sellerType: string;
  country: string;
  city?: string | null;
  verificationStatus: string;
  isActive: boolean;
  commissionRateBps: number;
  createdAt: string;
  user?: { email: string; emailVerified: boolean; status: string };
  verificationDocuments?: { id: string; documentType: string; fileName: string; uploadedAt: string; verified: boolean; notes?: string | null }[];
};

type SellerDetail = SellerRow & {
  region?: string | null;
  description?: string | null;
  craftingTechniques?: string | null;
  materialsUsed?: string | null;
  phone?: string | null;
  verificationRecords: { id: string; status: string; notes?: string | null; submittedAt: string; reviewedAt?: string | null }[];
};

export function SellerVerificationModule({ initialRecordId }: { initialRecordId?: string | null }) {
  const [tab, setTab] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialRecordId ?? null);
  const [confirmDecision, setConfirmDecision] = useState<{ kind: "seller" | "business"; id: string; name: string; action: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();

  const sellersQuery = useQuery({
    queryKey: ["admin-sellers", tab, page, search],
    queryFn: () => {
      if (tab === "WHOLESALE_BIZ") {
        const qs = new URLSearchParams({ page: String(page), limit: "20" });
        if (search) qs.set("q", search);
        return apiRequest<PageResult<Record<string, unknown>>>(`/admin/wholesale/businesses/pending?${qs}`);
      }
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (tab !== "ALL") qs.set("status", tab);
      if (search) qs.set("q", search);
      return apiRequest<PageResult<SellerRow>>(`/admin/suppliers?${qs}`);
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin-seller-detail", selectedId],
    queryFn: () => apiRequest<SellerDetail>(`/admin/suppliers/${encodeURIComponent(selectedId!)}`),
    enabled: !!selectedId && tab !== "WHOLESALE_BIZ",
  });

  async function submitDecision(reason: string) {
    if (!confirmDecision) return;
    setBusy(true);
    try {
      const path =
        confirmDecision.kind === "business"
          ? `/admin/wholesale/businesses/${encodeURIComponent(confirmDecision.id)}/verify`
          : `/admin/suppliers/${encodeURIComponent(confirmDecision.id)}/verify`;
      await apiRequest(path, {
        method: "PATCH",
        body: JSON.stringify({ action: confirmDecision.action, reason: reason || undefined }),
      });
      toast.success(`Verification decision recorded (${formatLabel(confirmDecision.action)}).`);
      setConfirmDecision(null);
      await client.invalidateQueries({ queryKey: ["admin-sellers"] });
      await client.invalidateQueries({ queryKey: ["admin-seller-detail"] });
      await client.invalidateQueries({ queryKey: ["admin-overview"] });
      await client.invalidateQueries({ queryKey: ["admin-ops-center"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function openDocument(documentId: string, isBusiness = false) {
    try {
      const endpoint = isBusiness
        ? `/admin/wholesale-business-documents/${encodeURIComponent(documentId)}/download`
        : `/admin/seller-documents/${encodeURIComponent(documentId)}/download`;
      const result = await apiRequest<{ url: string }>(endpoint);
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function toggleDocVerified(documentId: string, verified: boolean) {
    try {
      await apiRequest(`/admin/seller-documents/${encodeURIComponent(documentId)}`, {
        method: "PATCH",
        body: JSON.stringify({ verified }),
      });
      toast.success(verified ? "Document marked verified." : "Document marked unverified.");
      await client.invalidateQueries({ queryKey: ["admin-seller-detail"] });
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div>
      <SectionHeader
        eyebrow="Trust & Onboarding"
        title="Seller & Business Verification"
        description="Review Ethiopian artisans, cooperatives, suppliers, and wholesale buyer applications with signed document inspection."
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={tab}
          onChange={(v) => { setTab(v); setPage(1); setSelectedId(null); }}
          tabs={[
            { value: "PENDING", label: "Pending" },
            { value: "UNDER_REVIEW", label: "Under Review" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
            { value: "SUSPENDED", label: "Suspended" },
            { value: "ALL", label: "All Sellers" },
            { value: "WHOLESALE_BIZ", label: "Wholesale Buyers" },
          ]}
        />
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search business or country…" />
      </div>
      <Panel>
        {sellersQuery.isPending ? (
          <LoadingState />
        ) : sellersQuery.error ? (
          <ErrorBanner error={sellersQuery.error} onRetry={() => void sellersQuery.refetch()} />
        ) : !sellersQuery.data?.items.length ? (
          <EmptyState title="No applications in this queue" />
        ) : tab === "WHOLESALE_BIZ" ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Business</th>
                    <th className="px-5 py-3">Country</th>
                    <th className="px-5 py-3">Documents</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(sellersQuery.data.items as Record<string, unknown>[]).map((biz) => {
                    const docs = (biz["documents"] as { id: string; documentType: string }[]) ?? [];
                    return (
                      <tr key={String(biz["id"])} className="hover:bg-stone-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#141311]">{String(biz["businessName"])}</div>
                          <div className="text-xs text-stone-500">Reg: {String(biz["registrationNumber"] ?? "—")}</div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-stone-600">{String(biz["country"])}</td>
                        <td className="px-5 py-3.5">
                          {docs.length === 0 ? (
                            <span className="text-xs text-stone-400">None uploaded</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {docs.map((d) => (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => void openDocument(d.id, true)}
                                  className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-1 text-[11px] hover:border-[#C8963E]"
                                >
                                  <FileText size={11} /> {formatLabel(d.documentType)}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5"><StatusBadge status={String(biz["verificationStatus"])} /></td>
                        <td className="px-5 py-3.5 text-right space-x-1.5">
                          <button type="button" onClick={() => setConfirmDecision({ kind: "business", id: String(biz["id"]), name: String(biz["businessName"]), action: "approve" })} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white">Approve</button>
                          <button type="button" onClick={() => setConfirmDecision({ kind: "business", id: String(biz["id"]), name: String(biz["businessName"]), action: "request_info" })} className="rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-medium">Request info</button>
                          <button type="button" onClick={() => setConfirmDecision({ kind: "business", id: String(biz["id"]), name: String(biz["businessName"]), action: "reject" })} className="rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700">Reject</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={sellersQuery.data.totalPages} total={sellersQuery.data.total} onPageChange={setPage} />
          </>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Seller / Cooperative</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3">Docs</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Submitted</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(sellersQuery.data.items as SellerRow[]).map((s) => (
                    <tr key={s.id} className="hover:bg-stone-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#141311]">{s.businessName}</div>
                        <div className="text-xs text-stone-500">{s.user?.email ?? s.id}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-stone-600">{formatLabel(s.sellerType)}</td>
                      <td className="px-5 py-3.5 text-xs text-stone-600">{s.city ? `${s.city}, ` : ""}{s.country}</td>
                      <td className="px-5 py-3.5 text-xs tabular-nums">{s.verificationDocuments?.length ?? 0} files</td>
                      <td className="px-5 py-3.5"><StatusBadge status={s.verificationStatus} /></td>
                      <td className="px-5 py-3.5 text-xs text-stone-500">{formatDate(s.createdAt)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => setSelectedId(s.id)} className="inline-flex items-center gap-1 rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-medium hover:bg-stone-100"><Eye size={13} /> Inspect</button>
                          {s.verificationStatus !== "APPROVED" && (
                            <button type="button" onClick={() => setConfirmDecision({ kind: "seller", id: s.id, name: s.businessName, action: "approve" })} className="rounded-md bg-[#141311] px-2.5 py-1.5 text-xs font-semibold text-white">Approve</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={sellersQuery.data.totalPages} total={sellersQuery.data.total} onPageChange={setPage} />
          </>
        )}
      </Panel>

      <DetailDrawer
        open={!!selectedId && tab !== "WHOLESALE_BIZ"}
        title={detailQuery.data?.businessName ?? "Seller verification"}
        subtitle={selectedId ?? undefined}
        onClose={() => setSelectedId(null)}
        footer={
          detailQuery.data ? (
            <>
              <button type="button" onClick={() => setConfirmDecision({ kind: "seller", id: detailQuery.data!.id, name: detailQuery.data!.businessName, action: "request_info" })} className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700">Request info</button>
              <button type="button" onClick={() => setConfirmDecision({ kind: "seller", id: detailQuery.data!.id, name: detailQuery.data!.businessName, action: "reject" })} className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">Reject</button>
              {detailQuery.data.verificationStatus === "APPROVED" ? (
                <button type="button" onClick={() => setConfirmDecision({ kind: "seller", id: detailQuery.data!.id, name: detailQuery.data!.businessName, action: "suspend" })} className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white">Suspend seller</button>
              ) : (
                <button type="button" onClick={() => setConfirmDecision({ kind: "seller", id: detailQuery.data!.id, name: detailQuery.data!.businessName, action: "approve" })} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Approve seller</button>
              )}
            </>
          ) : undefined
        }
      >
        {detailQuery.isPending ? (
          <LoadingState />
        ) : detailQuery.error ? (
          <ErrorBanner error={detailQuery.error} />
        ) : detailQuery.data && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-stone-100 bg-stone-50 p-4">
              <Field label="Status" value={<StatusBadge status={detailQuery.data.verificationStatus} />} />
              <Field label="Type" value={formatLabel(detailQuery.data.sellerType)} />
              <Field label="Origin" value={[detailQuery.data.city, detailQuery.data.region, detailQuery.data.country].filter(Boolean).join(", ")} />
              <Field label="Commission" value={formatBps(detailQuery.data.commissionRateBps)} />
              <Field label="Email" value={detailQuery.data.user?.email} />
              <Field label="Phone" value={detailQuery.data.phone ?? "—"} />
            </dl>
            {(detailQuery.data.description || detailQuery.data.craftingTechniques || detailQuery.data.materialsUsed) && (
              <div className="space-y-3 rounded-xl border border-stone-200 p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Artisan & Production Profile</h4>
                {detailQuery.data.description && <p className="text-sm text-stone-700">{detailQuery.data.description}</p>}
                <dl className="grid grid-cols-2 gap-3">
                  <Field label="Techniques" value={detailQuery.data.craftingTechniques ?? "—"} />
                  <Field label="Materials" value={detailQuery.data.materialsUsed ?? "—"} />
                </dl>
              </div>
            )}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Supporting Documents</h4>
              {!detailQuery.data.verificationDocuments?.length ? (
                <p className="mt-2 rounded-lg border border-dashed border-stone-200 p-4 text-xs text-stone-500">No documents have been uploaded yet.</p>
              ) : (
                <div className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200">
                  {detailQuery.data.verificationDocuments.map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#141311]">{doc.fileName}</p>
                        <p className="text-xs text-stone-500">{formatLabel(doc.documentType)} · {formatDate(doc.uploadedAt)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={doc.verified ? "VERIFIED" : "PENDING"} />
                        <button type="button" onClick={() => void toggleDocVerified(doc.id, !doc.verified)} className="rounded border border-stone-200 px-2.5 py-1 text-xs font-medium">{doc.verified ? "Unverify" : "Verify"}</button>
                        <button type="button" onClick={() => void openDocument(doc.id)} className="inline-flex items-center gap-1 rounded bg-[#141311] px-2.5 py-1 text-xs font-medium text-white"><Download size={12} /> Open</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {detailQuery.data.verificationRecords.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Verification History</h4>
                <div className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200">
                  {detailQuery.data.verificationRecords.map((rec) => (
                    <div key={rec.id} className="px-4 py-3 text-xs">
                      <div className="flex items-center justify-between">
                        <StatusBadge status={rec.status} />
                        <span className="text-stone-400">{formatDateTime(rec.reviewedAt ?? rec.submittedAt)}</span>
                      </div>
                      {rec.notes && <p className="mt-1.5 text-stone-600">{rec.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={!!confirmDecision}
        title={`${formatLabel(confirmDecision?.action ?? "")} — ${confirmDecision?.name ?? ""}`}
        description="This decision is persisted in the database and recorded in the audit log."
        confirmLabel={formatLabel(confirmDecision?.action ?? "confirm")}
        destructive={confirmDecision?.action === "reject" || confirmDecision?.action === "suspend"}
        requireReason={confirmDecision?.action === "reject" || confirmDecision?.action === "suspend" || confirmDecision?.action === "request_info"}
        busy={busy}
        onCancel={() => setConfirmDecision(null)}
        onConfirm={(reason) => void submitDecision(reason)}
      />
    </div>
  );
}

type ProductRow = {
  id: string;
  name: string;
  countryOfOrigin: string;
  priceCurrency: string;
  wholesalePriceMinorUnits: string;
  retailPriceMinorUnits?: string | null;
  moq: number;
  status: string;
  updatedAt: string;
  seller: { id: string; businessName: string; country: string; verificationStatus: string };
  category?: { id: string; name: string } | null;
  images: { id: string; url: string; altText?: string | null; isPrimary: boolean }[];
  _count?: { certificationRecords: number; variants: number };
};

type ProductDetail = ProductRow & {
  description: string;
  productionLeadDays: number;
  attributes: { id: string; name: string; value: string }[];
  certificationRecords: { id: string; name: string; issuedBy?: string | null; expiresAt?: string | null }[];
};

export function ProductsModule({ initialRecordId }: { initialRecordId?: string | null }) {
  const [tab, setTab] = useState("PENDING_APPROVAL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialRecordId ?? null);
  const [decision, setDecision] = useState<{ id: string; name: string; action: "approve" | "reject" | "request_changes" | "suspend" | "restore" } | null>(null);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-products", tab, page, search],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (tab !== "ALL") qs.set("status", tab);
      if (search) qs.set("q", search);
      return apiRequest<PageResult<ProductRow>>(`/admin/products?${qs}`);
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin-product-detail", selectedId],
    queryFn: () => apiRequest<ProductDetail>(`/admin/products/${encodeURIComponent(selectedId!)}`),
    enabled: !!selectedId,
  });

  async function moderate(reason: string) {
    if (!decision) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/products/${encodeURIComponent(decision.id)}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ action: decision.action, reason: reason || undefined }),
      });
      toast.success(`Product updated (${formatLabel(decision.action)}).`);
      setDecision(null);
      await client.invalidateQueries({ queryKey: ["admin-products"] });
      await client.invalidateQueries({ queryKey: ["admin-product-detail"] });
      await client.invalidateQueries({ queryKey: ["admin-overview"] });
      await client.invalidateQueries({ queryKey: ["admin-ops-center"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <SectionHeader
        eyebrow="Catalog Governance"
        title="Product & Catalog Review"
        description="Moderate submitted handmade goods, inspect origin attributes and certifications, and enforce marketplace quality standards."
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={tab}
          onChange={(v) => { setTab(v); setPage(1); }}
          tabs={[
            { value: "PENDING_APPROVAL", label: "Pending Review" },
            { value: "ACTIVE", label: "Active" },
            { value: "REJECTED", label: "Rejected" },
            { value: "DRAFT", label: "Draft / Changes" },
            { value: "ARCHIVED", label: "Suspended" },
            { value: "ALL", label: "All Products" },
          ]}
        />
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search product or seller…" />
      </div>
      <Panel>
        {query.isPending ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data?.items.length ? (
          <EmptyState title="No products in this queue" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Seller</th>
                    <th className="px-5 py-3">Origin / Category</th>
                    <th className="px-5 py-3">Wholesale / MOQ</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {query.data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-stone-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {p.images[0]?.url ? (
                            <img src={p.images[0].url} alt={p.name} className="h-10 w-10 rounded-lg border border-stone-200 object-cover" />
                          ) : (
                            <div className="h-10 w-10 rounded-lg border border-stone-200 bg-stone-100" />
                          )}
                          <div className="min-w-0">
                            <div className="max-w-[240px] truncate font-medium text-[#141311]">{p.name}</div>
                            <div className="text-xs text-stone-400">{p._count?.certificationRecords ?? 0} certs · {p._count?.variants ?? 0} variants</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-medium text-stone-800">{p.seller.businessName}</div>
                        <div className="text-stone-400">{formatLabel(p.seller.verificationStatus)}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-stone-600">
                        <div>{p.countryOfOrigin}</div>
                        <div className="text-stone-400">{p.category?.name ?? "Uncategorized"}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs tabular-nums">
                        <div className="font-semibold text-[#141311]">{formatMinor(p.wholesalePriceMinorUnits, p.priceCurrency)}</div>
                        <div className="text-stone-400">MOQ {p.moq}</div>
                      </td>
                      <td className="px-5 py-3.5"><StatusBadge status={p.status} /></td>
                      <td className="px-5 py-3.5 text-right space-x-1.5">
                        <button type="button" onClick={() => setSelectedId(p.id)} className="rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-medium">Review</button>
                        {p.status === "PENDING_APPROVAL" && (
                          <button type="button" onClick={() => setDecision({ id: p.id, name: p.name, action: "approve" })} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white">Approve</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={query.data.totalPages} total={query.data.total} onPageChange={setPage} />
          </>
        )}
      </Panel>

      <DetailDrawer
        open={!!selectedId}
        title={detailQuery.data?.name ?? "Product review"}
        subtitle={selectedId ?? undefined}
        onClose={() => setSelectedId(null)}
        footer={
          detailQuery.data ? (
            <>
              <button type="button" onClick={() => setDecision({ id: detailQuery.data!.id, name: detailQuery.data!.name, action: "request_changes" })} className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700">Request changes</button>
              <button type="button" onClick={() => setDecision({ id: detailQuery.data!.id, name: detailQuery.data!.name, action: "reject" })} className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">Reject</button>
              {detailQuery.data.status === "ACTIVE" ? (
                <button type="button" onClick={() => setDecision({ id: detailQuery.data!.id, name: detailQuery.data!.name, action: "suspend" })} className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white">Suspend</button>
              ) : (
                <button type="button" onClick={() => setDecision({ id: detailQuery.data!.id, name: detailQuery.data!.name, action: detailQuery.data!.status === "ARCHIVED" ? "restore" : "approve" })} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">
                  {detailQuery.data.status === "ARCHIVED" ? "Restore" : "Approve & Publish"}
                </button>
              )}
            </>
          ) : undefined
        }
      >
        {detailQuery.isPending ? (
          <LoadingState />
        ) : detailQuery.error ? (
          <ErrorBanner error={detailQuery.error} />
        ) : detailQuery.data && (
          <div className="space-y-6">
            {detailQuery.data.images.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {detailQuery.data.images.map((img) => (
                  <img key={img.id} src={img.url} alt={img.altText ?? detailQuery.data!.name} className="aspect-square w-full rounded-lg border border-stone-200 object-cover" />
                ))}
              </div>
            )}
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-stone-100 bg-stone-50 p-4">
              <Field label="Status" value={<StatusBadge status={detailQuery.data.status} />} />
              <Field label="Seller" value={detailQuery.data.seller.businessName} />
              <Field label="Country of Origin" value={detailQuery.data.countryOfOrigin} />
              <Field label="Category" value={detailQuery.data.category?.name ?? "Uncategorized"} />
              <Field label="Wholesale Price" value={formatMinor(detailQuery.data.wholesalePriceMinorUnits, detailQuery.data.priceCurrency)} />
              <Field label="Retail Price" value={detailQuery.data.retailPriceMinorUnits ? formatMinor(detailQuery.data.retailPriceMinorUnits, detailQuery.data.priceCurrency) : "—"} />
              <Field label="MOQ" value={detailQuery.data.moq} />
              <Field label="Lead Time" value={`${detailQuery.data.productionLeadDays} days`} />
            </dl>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Description</h4>
              <p className="mt-1.5 whitespace-pre-line text-sm text-stone-700">{detailQuery.data.description}</p>
            </div>
            {detailQuery.data.attributes.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {detailQuery.data.attributes.map((a) => (
                  <div key={a.id} className="rounded-lg border border-stone-100 bg-stone-50 px-3 py-2 text-xs">
                    <span className="text-stone-500">{a.name}: </span>
                    <span className="font-medium text-stone-800">{a.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={!!decision}
        title={`${formatLabel(decision?.action ?? "")} — ${decision?.name ?? ""}`}
        description="This moderation action updates the live marketplace catalog and logs an audit entry."
        confirmLabel={formatLabel(decision?.action ?? "confirm")}
        destructive={decision?.action === "reject" || decision?.action === "suspend"}
        requireReason={decision?.action === "reject" || decision?.action === "request_changes" || decision?.action === "suspend"}
        busy={busy}
        onCancel={() => setDecision(null)}
        onConfirm={(reason) => void moderate(reason)}
      />
    </div>
  );
}

type OrderRow = {
  id: string;
  status: string;
  currency: string;
  totalMinorUnits: string;
  placedAt: string;
  buyer: { displayName: string; buyerType: string; user: { email: string } };
  sellerOrders: { id: string; status: string; currency?: string; totalMinorUnits?: string; sellerProfile: { businessName: string }; items?: { id: string; productNameSnapshot: string; quantity: number; subtotalMinorUnits: string }[]; shipment?: { status: string; trackingNumber?: string | null } | null }[];
  payments: { id: string; status: string; provider: string }[];
};

type OrderDetail = OrderRow & {
  address?: { recipientName: string; street: string; city: string; country: string } | null;
  sellerOrders: {
    id: string;
    status: string;
    currency: string;
    totalMinorUnits: string;
    commissionMinorUnits: string;
    sellerProfile: { businessName: string; country: string };
    items: { id: string; productNameSnapshot: string; quantity: number; subtotalMinorUnits: string }[];
    shipment?: { id: string; status: string; trackingNumber?: string | null } | null;
  }[];
};

export function OrdersModule({ initialRecordId, exceptionsOnly = false, canManage = true }: { initialRecordId?: string | null; exceptionsOnly?: boolean; canManage?: boolean }) {
  const [status, setStatus] = useState(exceptionsOnly ? "CANCELLED" : "");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialRecordId ?? null);
  const [nextStatus, setNextStatus] = useState("");
  const [confirmStatus, setConfirmStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-orders", page, search, status],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (status) qs.set("status", status);
      if (search) qs.set("q", search);
      return apiRequest<PageResult<OrderRow>>(`/admin/orders?${qs}`);
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin-order-detail", selectedId],
    queryFn: () => apiRequest<OrderDetail>(`/admin/orders/${encodeURIComponent(selectedId!)}`),
    enabled: !!selectedId,
  });

  async function updateOrderStatus(reason: string) {
    if (!selectedId || !confirmStatus) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/orders/${encodeURIComponent(selectedId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: confirmStatus, reason: reason.trim() || undefined }),
      });
      toast.success(`Order status changed to ${formatLabel(confirmStatus)}.`);
      setNextStatus("");
      setConfirmStatus("");
      await client.invalidateQueries({ queryKey: ["admin-orders"] });
      await client.invalidateQueries({ queryKey: ["admin-order-detail"] });
      await client.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <SectionHeader
        eyebrow="Orders & Fulfillment"
        title={exceptionsOnly ? "Order Exceptions" : "Orders Management"}
        description="Monitor B2C and wholesale orders, fulfillment stages, payments, and tracking numbers across every seller."
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          tabs={[
            { value: "", label: "All" },
            { value: "PENDING_PAYMENT", label: "Pending Payment" },
            { value: "PAID", label: "Paid" },
            { value: "PROCESSING", label: "Processing" },
            { value: "SHIPPED", label: "Shipped" },
            { value: "DELIVERED", label: "Delivered" },
            { value: "CANCELLED", label: "Cancelled" },
            { value: "REFUND_PENDING", label: "Refund Pending" },
          ]}
        />
        <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search order ID or buyer…" />
      </div>
      <Panel>
        {query.isPending ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data?.items.length ? (
          <EmptyState title="No orders found" description="Orders placed on the marketplace will appear here automatically." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Buyer</th>
                    <th className="px-5 py-3">Sellers</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Order Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {query.data.items.map((o) => (
                    <tr key={o.id} className="hover:bg-stone-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-mono text-xs font-medium text-[#141311]">{o.id}</div>
                        <div className="text-[11px] text-stone-400">{formatDateTime(o.placedAt)}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="font-medium text-stone-800">{o.buyer.displayName}</div>
                        <div className="text-stone-400">{formatLabel(o.buyer.buyerType)}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-stone-600">{o.sellerOrders.map((so) => so.sellerProfile.businessName).join(", ") || "—"}</td>
                      <td className="px-5 py-3.5">{o.payments[0] ? <StatusBadge status={o.payments[0].status} /> : <span className="text-xs text-stone-400">None</span>}</td>
                      <td className="px-5 py-3.5"><StatusBadge status={o.status} /></td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums">{formatMinor(o.totalMinorUnits, o.currency)}</td>
                      <td className="px-5 py-3.5 text-right"><button type="button" onClick={() => setSelectedId(o.id)} className="rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-medium">Details</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={query.data.totalPages} total={query.data.total} onPageChange={setPage} />
          </>
        )}
      </Panel>

      <DetailDrawer
        open={!!selectedId}
        title="Order details"
        subtitle={selectedId ?? undefined}
        onClose={() => { setSelectedId(null); setNextStatus(""); }}
        footer={
          canManage && detailQuery.data && (
            <div className="flex items-center gap-2">
              <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs">
                <option value="">Update status…</option>
                {["PENDING_PAYMENT", "PAID", "PROCESSING", "READY_FOR_SHIPMENT", "SHIPPED", "DELIVERED", "CANCELLED", "REFUND_PENDING", "REFUNDED"].map((st) => (
                  <option key={st} value={st}>{formatLabel(st)}</option>
                ))}
              </select>
              <button type="button" disabled={!nextStatus || busy} onClick={() => setConfirmStatus(nextStatus)} className="rounded-lg bg-[#141311] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">Save status</button>
            </div>
          )
        }
      >
        {detailQuery.isPending ? <LoadingState /> : detailQuery.error ? <ErrorBanner error={detailQuery.error} /> : detailQuery.data && (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-stone-100 bg-stone-50 p-4">
              <Field label="Status" value={<StatusBadge status={detailQuery.data.status} />} />
              <Field label="Total" value={formatMinor(detailQuery.data.totalMinorUnits, detailQuery.data.currency)} />
              <Field label="Buyer" value={`${detailQuery.data.buyer.displayName} (${detailQuery.data.buyer.user.email})`} />
              <Field label="Placed" value={formatDateTime(detailQuery.data.placedAt)} />
            </dl>
            <div className="space-y-3">
              {detailQuery.data.sellerOrders.map((so) => (
                <div key={so.id} className="rounded-xl border border-stone-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{so.sellerProfile.businessName}</span>
                    <StatusBadge status={so.status} />
                  </div>
                  <div className="mt-2 divide-y divide-stone-100 text-xs">
                    {(so.items ?? []).map((item) => (
                      <div key={item.id} className="flex justify-between py-2">
                        <span>{item.productNameSnapshot} × {item.quantity}</span>
                        <span className="font-medium tabular-nums">{formatMinor(item.subtotalMinorUnits, so.currency)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DetailDrawer>
      <ConfirmDialog
        open={!!confirmStatus}
        title="Update order status?"
        description={`Change order ${selectedId ?? ""} to ${formatLabel(confirmStatus)}. This action is recorded in the order history.`}
        confirmLabel="Update status"
        destructive={confirmStatus === "CANCELLED" || confirmStatus === "REFUNDED"}
        requireReason={confirmStatus === "CANCELLED" || confirmStatus === "REFUNDED"}
        busy={busy}
        onCancel={() => setConfirmStatus("")}
        onConfirm={(reason) => void updateOrderStatus(reason)}
      />
    </div>
  );
}

export function CategoriesModule({ canManage = true }: { canManage?: boolean }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tab, setTab] = useState<"categories" | "brands">("categories");
  const client = useQueryClient();

  const catQuery = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => apiRequest<{ items: { id: string; name: string; slug: string; isActive: boolean; _count: { products: number } }[] }>("/admin/categories"),
  });
  const brandQuery = useQuery({
    queryKey: ["admin-brands"],
    queryFn: () => apiRequest<{ items: { id: string; name: string; slug: string; isActive: boolean; _count: { products: number } }[] }>("/admin/brands"),
  });

  async function createItem(e: React.FormEvent) {
    e.preventDefault();
    try {
      const path = tab === "categories" ? "/admin/categories" : "/admin/brands";
      await apiRequest(path, { method: "POST", body: JSON.stringify({ name, description: description || undefined }) });
      await client.invalidateQueries({ queryKey: [tab === "categories" ? "admin-categories" : "admin-brands"] });
      setName("");
      setDescription("");
      toast.success(`${tab === "categories" ? "Category" : "Brand"} created.`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function toggleActive(id: string, isActive: boolean) {
    try {
      const path = tab === "categories" ? `/admin/categories/${id}` : `/admin/brands/${id}`;
      await apiRequest(path, { method: "PATCH", body: JSON.stringify({ isActive }) });
      await client.invalidateQueries({ queryKey: [tab === "categories" ? "admin-categories" : "admin-brands"] });
      toast.success("Visibility updated.");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const activeQuery = tab === "categories" ? catQuery : brandQuery;

  return (
    <div>
      <SectionHeader eyebrow="Catalog Structure" title="Categories & Brands" description="Manage product taxonomy, visibility, and Ethiopian brand classifications." />
      <div className="mb-4">
        <FilterTabs
          value={tab}
          onChange={(v) => setTab(v as "categories" | "brands")}
          tabs={[
            { value: "categories", label: "Categories", count: catQuery.data?.items.length },
            { value: "brands", label: "Brands", count: brandQuery.data?.items.length },
          ]}
        />
      </div>
      {canManage && <Panel className="mb-5" title={`Add new ${tab === "categories" ? "category" : "brand"}`}>
        <form onSubmit={(e) => void createItem(e)} className="flex flex-wrap items-end gap-3 p-5">
          <label className="min-w-[180px] flex-1 text-xs font-medium text-stone-600">
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={tab === "categories" ? "e.g. Handwoven Textiles" : "e.g. Sabahar"} className="mt-1 h-9 w-full rounded-lg border border-stone-200 px-3 text-sm" />
          </label>
          <label className="min-w-[220px] flex-[2] text-xs font-medium text-stone-600">
            Description
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description" className="mt-1 h-9 w-full rounded-lg border border-stone-200 px-3 text-sm" />
          </label>
          <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#141311] px-4 text-xs font-semibold text-white"><Plus size={14} /> Create</button>
        </form>
      </Panel>}
      <Panel>
        {activeQuery.isPending ? <LoadingState /> : activeQuery.error ? <ErrorBanner error={activeQuery.error} /> : !activeQuery.data?.items.length ? (
          <EmptyState title={`No ${tab} created yet`} description="Use the form above to add your first entry." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Slug</th>
                  <th className="px-5 py-3">Products</th>
                  <th className="px-5 py-3">Visibility</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {activeQuery.data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50/70">
                    <td className="px-5 py-3 font-medium text-[#141311]">{item.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-stone-500">{item.slug}</td>
                    <td className="px-5 py-3 text-xs tabular-nums">{item._count.products}</td>
                    <td className="px-5 py-3"><StatusBadge status={item.isActive ? "ACTIVE" : "ARCHIVED"} /></td>
                    <td className="px-5 py-3 text-right">
                      {canManage ? <button type="button" onClick={() => void toggleActive(item.id, !item.isActive)} className="rounded-md border border-stone-200 px-2.5 py-1.5 text-xs font-medium">{item.isActive ? "Hide" : "Show"}</button> : <span className="text-xs text-stone-400">View only</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
