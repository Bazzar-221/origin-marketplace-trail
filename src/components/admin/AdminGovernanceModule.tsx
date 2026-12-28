import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import { ConfirmDialog, EmptyState, ErrorBanner, FilterTabs, LoadingState, Pagination, Panel, SearchBar, SectionHeader, StatusBadge } from "./AdminUI";
import { formatDateTime, formatLabel } from "./format";
import type { PageResult } from "./types";

type GovTab = "staff" | "roles" | "audit" | "security";
type StaffRecord = { id: string; fullName: string; department?: string | null; employeeId?: string | null; permissions: string[]; isActive: boolean; mfaEnabled: boolean; createdAt: string; user: { id: string; email: string; roles: string[]; status: string; emailVerified: boolean } };
type GenericRow = Record<string, unknown> & { id: string };

export function AdminGovernanceModule({ permissions, role }: { permissions: string[]; role: string }) {
  const available: { id: GovTab; label: string; permission: string }[] = [
    { id: "staff", label: "Staff management", permission: "staff.manage" },
    { id: "roles", label: "Roles & permissions", permission: "roles.manage" },
    { id: "audit", label: "Audit logs", permission: "audit.read" },
    { id: "security", label: "Security center", permission: "settings.manage" },
  ];
  const visible = available.filter((item) => permissions.includes("*") || permissions.includes(item.permission));
  const [tab, setTab] = useState<GovTab>(visible[0]?.id ?? "staff");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<{ id: string; kind: "staff" | "session"; active?: boolean; email?: string } | null>(null);
  const [newPermission, setNewPermission] = useState("");
  const [grantRole, setGrantRole] = useState("USER_ADMIN");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("USER_ADMIN");
  const [inviteLink, setInviteLink] = useState("");
  const client = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-governance", tab, page, search],
    enabled: visible.some((item) => item.id === tab),
    queryFn: async () => {
      if (tab === "roles") return apiRequest<{ roles: string[]; roleDefaults: Record<string, string[]>; permissions: GenericRow[]; grants: GenericRow[] }>("/admin/roles-permissions");
      if (tab === "security") return apiRequest<{ mfaEnforcementEnabled: boolean; activeSessions: GenericRow[]; staffSecurity: GenericRow[]; securityLogs: GenericRow[] }>("/admin/security");
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) qs.set("q", search);
      return apiRequest<PageResult<StaffRecord | GenericRow>>(`/admin/${tab === "audit" ? "audit-logs" : "staff"}?${qs}`);
    },
  });

  async function commitConfirmation(reason: string) {
    if (!confirm) return;
    try {
      if (confirm.kind === "staff") {
        await apiRequest(`/admin/staff/${encodeURIComponent(confirm.id)}/status`, { method: "PATCH", body: JSON.stringify({ isActive: confirm.active, reason }) });
      } else {
        await apiRequest(`/admin/security/sessions/${encodeURIComponent(confirm.id)}/revoke`, { method: "PATCH" });
      }
      toast.success(confirm.kind === "staff" ? `Staff account ${confirm.active ? "reactivated" : "deactivated"}.` : "Session revoked.");
      setConfirm(null);
      await client.invalidateQueries({ queryKey: ["admin-governance"] });
    } catch (error) { toast.error((error as Error).message); }
  }

  async function grant() {
    try {
      await apiRequest("/admin/roles-permissions", { method: "POST", body: JSON.stringify({ role: grantRole, code: newPermission.trim() }) });
      setNewPermission(""); toast.success("Role permission granted."); await client.invalidateQueries({ queryKey: ["admin-governance"] });
    } catch (error) { toast.error((error as Error).message); }
  }

  const result = query.data;
  const pageData = result && "items" in result ? result as PageResult<StaffRecord | GenericRow> : null;
  const title = tab === "staff" ? "Staff management" : tab === "roles" ? "Roles & permissions" : tab === "audit" ? "Audit logs" : "Security center";

  return <div>
    <SectionHeader eyebrow="Platform governance" title="Staff, roles & security" description="Manage invited staff, permission grants, sensitive audit history, and live session controls." />
    <div className="mb-4 overflow-x-auto"><FilterTabs value={tab} onChange={(value) => { setTab(value as GovTab); setPage(1); setSearch(""); }} tabs={visible.map((item) => ({ value: item.id, label: item.label }))} /></div>
    {(tab === "staff" || tab === "audit") && <div className="mb-4"><SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={tab === "staff" ? "Search staff or department…" : "Search action, resource or actor…"} /></div>}

    {tab === "staff" && role === "SUPER_ADMIN" && <Panel className="mb-4" title="Invite staff" description="The invitation is single use, expires in 48 hours, and requires MFA enrollment.">
      <form onSubmit={async (event) => { event.preventDefault(); try { const item = await apiRequest<{ invitationToken: string }>("/admin/staff/invitations", { method: "POST", body: JSON.stringify({ email: inviteEmail, fullName: inviteName, role: inviteRole }) }); setInviteLink(`${window.location.origin}/admin/invite?token=${encodeURIComponent(item.invitationToken)}`); toast.success("Staff invitation created."); await client.invalidateQueries({ queryKey: ["admin-governance"] }); } catch (error) { toast.error((error as Error).message); } }} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <input required type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="Work email" className="h-9 rounded-lg border border-stone-200 px-3 text-sm" />
        <input required minLength={2} maxLength={160} value={inviteName} onChange={(event) => setInviteName(event.target.value)} placeholder="Full name" className="h-9 rounded-lg border border-stone-200 px-3 text-sm" />
        <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} className="h-9 rounded-lg border border-stone-200 px-3 text-sm">{["PLATFORM_ADMIN", "USER_ADMIN", "PRODUCT_ADMIN", "OPERATIONS_ADMIN", "WAREHOUSE_OPERATOR", "LOGISTICS_MANAGER", "FINANCE_MANAGER", "SUPPORT_AGENT"].map((value) => <option key={value}>{value}</option>)}</select>
        <button className="h-9 rounded-lg bg-[#141311] px-4 text-xs font-semibold text-white">Create invitation</button>
        {inviteLink && <p className="break-all text-xs text-emerald-700 sm:col-span-2 xl:col-span-4">Invitation link: {inviteLink}</p>}
      </form>
    </Panel>}

    <Panel title={title}>
      {query.isPending ? <LoadingState /> : query.error ? <ErrorBanner error={query.error} onRetry={() => void query.refetch()} /> : tab === "roles" ? <RolesView data={result as { roles: string[]; roleDefaults: Record<string, string[]>; permissions: GenericRow[]; grants: GenericRow[] }} canManage={permissions.includes("*") || permissions.includes("roles.manage")} grantRole={grantRole} setGrantRole={setGrantRole} newPermission={newPermission} setNewPermission={setNewPermission} onGrant={() => void grant()} onRevoke={async (id) => { try { await apiRequest(`/admin/roles-permissions/${encodeURIComponent(id)}`, { method: "DELETE" }); toast.success("Permission grant revoked."); await client.invalidateQueries({ queryKey: ["admin-governance"] }); } catch (error) { toast.error((error as Error).message); } }} /> : tab === "security" ? <SecurityView data={result as { mfaEnforcementEnabled: boolean; activeSessions: GenericRow[]; staffSecurity: GenericRow[]; securityLogs: GenericRow[] }} canRevoke={permissions.includes("*") || permissions.includes("settings.manage")} onRevoke={(id, email) => setConfirm({ id, kind: "session", email })} /> : !pageData?.items.length ? <EmptyState title={tab === "staff" ? "No staff members" : "No audit records"} description="No live database records match this view." /> : <>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500"><tr>{tab === "staff" ? <><th className="px-5 py-3">Staff member</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">MFA</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Action</th></> : <><th className="px-5 py-3">Time</th><th className="px-5 py-3">Actor</th><th className="px-5 py-3">Action</th><th className="px-5 py-3">Resource</th><th className="px-5 py-3">Record</th></>}</tr></thead><tbody className="divide-y divide-stone-100">{pageData.items.map((raw) => {
          if (tab === "staff") { const item = raw as StaffRecord; return <tr key={item.id}><td className="px-5 py-3"><div className="font-medium">{item.fullName}</div><div className="text-xs text-stone-500">{item.user.email}{item.department ? ` · ${item.department}` : ""}</div></td><td className="px-5 py-3 text-xs">{item.user.roles.map(formatLabel).join(", ")}</td><td className="px-5 py-3"><StatusBadge status={item.mfaEnabled ? "ENABLED" : "DISABLED"} /></td><td className="px-5 py-3"><StatusBadge status={item.isActive ? "ACTIVE" : "SUSPENDED"} /></td><td className="px-5 py-3 text-right">{item.user.roles.includes("SUPER_ADMIN") ? <span className="text-xs text-stone-400">Protected owner</span> : <button type="button" onClick={() => setConfirm({ id: item.id, kind: "staff", active: !item.isActive, email: item.user.email })} className="rounded-md border border-stone-200 px-3 py-1.5 text-xs">{item.isActive ? "Deactivate" : "Reactivate"}</button>}</td></tr>; }
          const item = raw as GenericRow; const actor = item["user"] as { email?: string } | undefined; return <tr key={item.id}><td className="px-5 py-3 text-xs text-stone-500">{item["createdAt"] ? formatDateTime(String(item["createdAt"])) : "—"}</td><td className="px-5 py-3 text-xs">{actor?.email ?? "System"}</td><td className="px-5 py-3 font-medium">{String(item["action"] ?? "—")}</td><td className="px-5 py-3 text-xs">{String(item["resource"] ?? "—")}</td><td className="px-5 py-3 font-mono text-xs">{String(item["resourceId"] ?? "—")}</td></tr>;
        })}</tbody></table></div><Pagination page={pageData.page} totalPages={pageData.totalPages} total={pageData.total} onPageChange={setPage} />
      </>}
    </Panel>
    <ConfirmDialog open={!!confirm} title={confirm?.kind === "session" ? "Revoke session?" : confirm?.active ? "Reactivate staff member?" : "Deactivate staff member?"} description={confirm?.kind === "session" ? `The active session for ${confirm.email ?? "this account"} will stop working immediately.` : `This action affects ${confirm?.email ?? "the staff account"}. Deactivation revokes active sessions.`} confirmLabel={confirm?.kind === "session" ? "Revoke session" : confirm?.active ? "Reactivate" : "Deactivate staff"} destructive={confirm?.kind === "session" || !confirm?.active} requireReason={confirm?.kind === "staff" && !confirm.active} onCancel={() => setConfirm(null)} onConfirm={(reason) => void commitConfirmation(reason)} />
  </div>;
}

function RolesView({ data, canManage, grantRole, setGrantRole, newPermission, setNewPermission, onGrant, onRevoke }: { data: { roles: string[]; roleDefaults: Record<string, string[]>; permissions: GenericRow[]; grants: GenericRow[] }; canManage: boolean; grantRole: string; setGrantRole: (role: string) => void; newPermission: string; setNewPermission: (value: string) => void; onGrant: () => void; onRevoke: (id: string) => void }) {
  return <div className="p-4">
    {canManage && <form onSubmit={(event) => { event.preventDefault(); onGrant(); }} className="mb-5 flex flex-wrap items-end gap-3"><label className="text-xs font-medium text-stone-600">Role<select value={grantRole} onChange={(event) => setGrantRole(event.target.value)} className="mt-1 block h-9 rounded-lg border border-stone-200 px-3">{data.roles.filter((roleName) => roleName !== "SUPER_ADMIN").map((roleName) => <option key={roleName}>{roleName}</option>)}</select></label><label className="min-w-64 flex-1 text-xs font-medium text-stone-600">Permission code<input required value={newPermission} onChange={(event) => setNewPermission(event.target.value)} placeholder="e.g. content.manage" className="mt-1 h-9 w-full rounded-lg border border-stone-200 px-3 text-sm" /></label><button className="h-9 rounded-lg bg-[#141311] px-4 text-xs font-semibold text-white">Grant permission</button></form>}
    <div className="grid gap-4 lg:grid-cols-2">{data.roles.filter((roleName) => roleName !== "BUYER" && roleName !== "SELLER").map((roleName) => { const grants = data.grants.filter((grant) => grant["role"] === roleName); return <div key={roleName} className="rounded-lg border border-stone-200 p-4"><h4 className="text-sm font-semibold">{formatLabel(roleName)}</h4><div className="mt-3 flex flex-wrap gap-1.5">{(data.roleDefaults[roleName] ?? []).map((permission) => <span key={permission} className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] text-stone-600">{permission} · default</span>)}{grants.map((grant) => { const permission = grant["permission"] as { code?: string } | undefined; return <span key={grant.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-800">{permission?.code ?? "permission"}{canManage && <button type="button" aria-label={`Revoke ${permission?.code ?? "permission"}`} onClick={() => onRevoke(grant.id)} className="ml-1 font-bold">×</button>}</span>; })}</div></div>; })}</div>
  </div>;
}

function SecurityView({ data, canRevoke, onRevoke }: { data: { mfaEnforcementEnabled: boolean; activeSessions: GenericRow[]; staffSecurity: GenericRow[]; securityLogs: GenericRow[] }; canRevoke: boolean; onRevoke: (id: string, email: string) => void }) {
  return <div className="space-y-5 p-4"><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-lg bg-stone-50 p-4"><div className="text-xs text-stone-500">Staff MFA enforcement</div><div className="mt-2"><StatusBadge status={data.mfaEnforcementEnabled ? "ENABLED" : "DISABLED"} /></div></div><div className="rounded-lg bg-stone-50 p-4"><div className="text-xs text-stone-500">Active staff profiles</div><div className="mt-2 text-xl font-semibold">{data.staffSecurity.filter((item) => item["isActive"] === true).length}</div></div><div className="rounded-lg bg-stone-50 p-4"><div className="text-xs text-stone-500">Live sessions</div><div className="mt-2 text-xl font-semibold">{data.activeSessions.length}</div></div></div><h4 className="text-sm font-semibold">Active sessions</h4>{data.activeSessions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-stone-50 text-[11px] uppercase text-stone-500"><tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Device / IP</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-stone-100">{data.activeSessions.map((session) => { const user = session["user"] as { email?: string } | undefined; return <tr key={session.id}><td className="px-4 py-3">{user?.email ?? "Unknown account"}</td><td className="px-4 py-3 text-xs text-stone-500">{String(session["ipAddress"] ?? "IP unavailable")} · {String(session["userAgent"] ?? "Device unavailable").slice(0, 45)}</td><td className="px-4 py-3 text-xs">{String(session["expiresAt"] ?? "—")}</td><td className="px-4 py-3 text-right">{canRevoke ? <button type="button" onClick={() => onRevoke(session.id, user?.email ?? "account")} className="rounded-md border border-rose-200 px-3 py-1.5 text-xs text-rose-700">Revoke</button> : "—"}</td></tr>; })}</tbody></table></div> : <EmptyState title="No active sessions" description="There are no unrevoked sessions at the moment." />}<p className="text-xs text-stone-500">The API redacts secrets and returns only MFA posture, session metadata, and security events.</p></div>;
}
