import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { ApiError } from "@/lib/api-client";
import { formatLabel } from "./format";

export function StatusBadge({ status }: { status?: string | null }) {
  const value = status ?? "UNKNOWN";
  const upper = value.toUpperCase();
  let cls = "bg-stone-100 text-stone-700 border-stone-200";
  if (
    ["ACTIVE", "APPROVED", "DELIVERED", "SUCCEEDED", "PAID", "RESOLVED", "HEALTHY", "VERIFIED", "ENABLED", "ACCEPTED", "ORDERED"].includes(upper)
  ) {
    cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (
    ["PENDING", "PENDING_APPROVAL", "PENDING_PAYMENT", "UNDER_REVIEW", "PROCESSING", "IN_PROGRESS", "IN_TRANSIT", "CUSTOMS", "SUBMITTED", "QUOTED", "NEGOTIATING", "PENDING_CUSTOMER", "REFUND_PENDING", "DRAFT", "MEDIUM", "EXPIRING_SOON"].includes(upper)
  ) {
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (
    ["SUSPENDED", "REJECTED", "FAILED", "CANCELLED", "DISPUTED", "CLOSED", "LOST", "ESCALATED", "URGENT", "HIGH", "DEGRADED", "DISABLED", "EXPIRED", "RETURNED", "ARCHIVED"].includes(upper)
  ) {
    cls = "bg-rose-50 text-rose-700 border-rose-200";
  } else if (["LOW", "COLLECTED", "READY_FOR_SHIPMENT", "OPEN", "PARTIALLY_REFUNDED"].includes(upper)) {
    cls = "bg-sky-50 text-sky-700 border-sky-200";
  }
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cls}`}>
      {formatLabel(value)}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  onClick,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  accent?: "default" | "gold" | "danger" | "success";
  onClick?: () => void;
}) {
  const iconWrap =
    accent === "gold"
      ? "bg-[#C8963E]/15 text-[#9a6f20]"
      : accent === "danger"
        ? "bg-rose-50 text-rose-600"
        : accent === "success"
          ? "bg-emerald-50 text-emerald-700"
          : "bg-stone-100 text-stone-600";

  const Wrapper = onClick ? "button" : "div";
  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`group rounded-xl border border-stone-200/90 bg-white p-4 text-left shadow-[0_1px_2px_rgba(20,19,17,0.04)] transition ${
        onClick ? "cursor-pointer hover:border-[#C8963E]/60 hover:shadow-md" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-stone-500">{label}</span>
        <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrap}`}>
          <Icon size={16} />
        </span>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight text-[#141311] tabular-nums">
        {typeof value === "number" ? value.toLocaleString() : value}
      </div>
      {sub && <div className="mt-1.5 text-xs text-stone-500">{sub}</div>}
    </Wrapper>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-stone-200/90 bg-white shadow-[0_1px_2px_rgba(20,19,17,0.04)] ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <div>
            {title && <h3 className="text-sm font-semibold text-[#141311]">{title}</h3>}
            {description && <p className="mt-0.5 text-xs text-stone-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9a6f20]">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#141311]">{title}</h2>
        {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder = "Search records…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="relative flex items-center">
      <Search size={15} className="pointer-events-none absolute left-3 text-stone-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-56 rounded-lg border border-stone-200 bg-white pl-9 pr-8 text-sm text-stone-800 placeholder:text-stone-400 focus:border-[#C8963E] focus:outline-none focus:ring-2 focus:ring-[#C8963E]/15 sm:w-64"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 rounded p-0.5 text-stone-400 hover:text-stone-700"
        >
          <X size={14} />
        </button>
      )}
    </label>
  );
}

export function FilterTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: string; label: string; count?: number | undefined }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 p-1">
      {tabs.map((tab) => {
        const active = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              active
                ? "bg-[#141311] text-white shadow-sm"
                : "text-stone-600 hover:bg-white hover:text-stone-900"
            }`}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${active ? "bg-[#C8963E] text-[#141311] font-bold" : "bg-stone-200/80 text-stone-700"}`}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  if (total === 0) return null;
  const safeTotalPages = Math.max(1, totalPages);
  return (
    <div className="flex items-center justify-between border-t border-stone-100 px-5 py-3 text-xs text-stone-500">
      <span>
        Page <strong className="text-stone-800">{page}</strong> of{" "}
        <strong className="text-stone-800">{safeTotalPages}</strong> ·{" "}
        <span className="tabular-nums">{total.toLocaleString()}</span> records
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={14} /> Prev
        </button>
        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function LoadingState({ label = "Loading live database records…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-sm text-stone-500">
      <Loader2 size={22} className="animate-spin text-[#C8963E]" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title = "No records found",
  description = "No live database records match this filter right now.",
  action,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-stone-500">
        <BadgeCheck size={22} />
      </span>
      <h4 className="mt-3 text-sm font-semibold text-[#141311]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-5 text-stone-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const err = error instanceof Error ? error : new Error("Unexpected error.");
  const status = error instanceof ApiError ? error.status : undefined;
  const isForbidden = status === 403;
  const isUnauthorized = status === 401;
  return (
    <div role="alert" className="m-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      <div className="flex items-start gap-2.5">
        {isForbidden ? <ShieldAlert size={18} className="mt-0.5 shrink-0" /> : <AlertCircle size={18} className="mt-0.5 shrink-0" />}
        <div>
          <p className="font-semibold">
            {isUnauthorized
              ? "Session expired"
              : isForbidden
                ? "Permission denied"
                : "Could not load records"}
          </p>
          <p className="mt-0.5 text-xs text-rose-700">
            {isUnauthorized
              ? "Please sign in again to continue."
              : isForbidden
                ? "Your role does not have permission to access this resource."
                : err.message}
          </p>
        </div>
      </div>
      {isUnauthorized ? (
        <a href="/admin/login" className="rounded-lg bg-[#141311] px-3 py-1.5 text-xs font-semibold text-white">
          Sign in
        </a>
      ) : onRetry && !isForbidden ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          <RefreshCw size={12} /> Retry
        </button>
      ) : null}
    </div>
  );
}

export function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  subtitle?: string | undefined;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode | undefined;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-6 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold text-[#141311]">{title}</h3>
            {subtitle && <p className="mt-0.5 truncate text-xs text-stone-500 font-mono">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 bg-stone-50 px-6 py-4">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  requireReason = false,
  reasonLabel = "Reason / notes",
  reasonPlaceholder = "Provide a clear reason for the audit log…",
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  if (!open) return null;
  const disabled = busy || (requireReason && !reason.trim());

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${destructive ? "bg-rose-100 text-rose-600" : "bg-[#C8963E]/15 text-[#9a6f20]"}`}>
            <AlertTriangle size={20} />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#141311]">{title}</h3>
            <p className="mt-1 text-sm text-stone-600">{description}</p>
          </div>
        </div>
        {(requireReason || reasonLabel) && (
          <label className="mt-4 block text-xs font-medium text-stone-700">
            {reasonLabel} {requireReason && <span className="text-rose-600">*</span>}
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder={reasonPlaceholder}
              className="mt-1.5 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-800 focus:border-[#C8963E] focus:outline-none focus:ring-2 focus:ring-[#C8963E]/15"
            />
          </label>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onConfirm(reason.trim())}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
              destructive ? "bg-rose-600 hover:bg-rose-700" : "bg-[#141311] hover:bg-stone-800"
            }`}
          >
            {busy && <Loader2 size={13} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-stone-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-stone-900">{value ?? "—"}</dd>
    </div>
  );
}
