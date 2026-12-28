import { useRef, useState, type RefObject } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  MailCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Verification status messaging per task spec
// ---------------------------------------------------------------------------
type StatusConfig = {
  icon: React.ElementType;
  borderClass: string;
  bgClass: string;
  iconClass: string;
  heading: string;
  body: string;
};

const SELLER_STATUS_CONFIG: Record<string, StatusConfig | undefined> = {
  DRAFT: {
    icon: Info,
    borderClass: "border-zinc-300",
    bgClass: "bg-zinc-50",
    iconClass: "text-zinc-500",
    heading: "Complete your seller setup",
    body: "Complete your business profile and submit your documents to begin verification.",
  },
  PENDING: {
    icon: Clock,
    borderClass: "border-amber-300",
    bgClass: "bg-amber-50",
    iconClass: "text-amber-600",
    heading: "Your verification application has been submitted.",
    body: "Your application is awaiting review. We will notify you when a decision is made.",
  },
  SUBMITTED: {
    icon: Clock,
    borderClass: "border-amber-300",
    bgClass: "bg-amber-50",
    iconClass: "text-amber-600",
    heading: "Your verification application has been submitted.",
    body: "Your application is awaiting review. We will notify you when a decision is made.",
  },
  UNDER_REVIEW: {
    icon: RefreshCw,
    borderClass: "border-blue-300",
    bgClass: "bg-blue-50",
    iconClass: "text-blue-600",
    heading: "Your business verification is being reviewed by ORIGIN.",
    body: "Our team is reviewing your documents. This typically takes 2–5 business days.",
  },
  ADDITIONAL_INFORMATION_REQUIRED: {
    icon: ShieldAlert,
    borderClass: "border-orange-300",
    bgClass: "bg-orange-50",
    iconClass: "text-orange-600",
    heading: "Additional information is required to complete your verification.",
    body: "Please upload additional documents or update your business profile, then resubmit.",
  },
  APPROVED: {
    icon: ShieldCheck,
    borderClass: "border-emerald-300",
    bgClass: "bg-emerald-50",
    iconClass: "text-emerald-600",
    heading: "Your business has been verified.",
    body: "You can now access approved seller activities including publishing products.",
  },
  REJECTED: {
    icon: ShieldX,
    borderClass: "border-red-300",
    bgClass: "bg-red-50",
    iconClass: "text-red-600",
    heading: "Your verification application requires attention.",
    body: "Review the feedback and follow the instructions. Upload updated documents and resubmit.",
  },
  SUSPENDED: {
    icon: XCircle,
    borderClass: "border-orange-400",
    bgClass: "bg-orange-50",
    iconClass: "text-orange-700",
    heading: "Your seller account has been suspended.",
    body: "Contact ORIGIN support for further information.",
  },
};

export function VerificationNotice() {
  const {
    account,
    requestMyEmailVerification,
    submitSellerVerification,
    uploadSellerVerificationDocument,
    uploadWholesaleBusinessDocument,
  } = useAccount();
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documentType, setDocumentType] = useState("ID_DOCUMENT");
  const fileInput = useRef<HTMLInputElement>(null);
  if (!account) return null;

  const emailCopy =
    account.role === "seller"
      ? "Verify your email to submit your seller application."
      : account.role === "wholesale-buyer"
        ? "Verify your email to submit wholesale requests."
        : "Verify your email before placing your first order.";

  async function resend() {
    setSending(true);
    try {
      const result = await requestMyEmailVerification();
      if (result === "already-verified") toast.success("Your email is already verified.");
      else if (result === "confirmed")
        toast.success("The email provider accepted your verification message.");
      else toast.info("The message was not confirmed. Wait a minute and try again.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not request verification email.",
      );
    } finally {
      setSending(false);
    }
  }

  async function submitSeller() {
    setSubmitting(true);
    try {
      await submitSellerVerification();
      toast.success("Seller application submitted for review.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit seller application.");
    } finally {
      setSubmitting(false);
    }
  }

  async function uploadDocument(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      if (account!.role === "seller") await uploadSellerVerificationDocument(file, documentType);
      else await uploadWholesaleBusinessDocument(file, documentType);
      toast.success("Verification document uploaded securely.");
      if (fileInput.current) fileInput.current.value = "";
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not upload verification document.",
      );
    } finally {
      setUploading(false);
    }
  }

  // Email pending banner — shown to all roles until email is verified
  if (!account.emailVerified) {
    return (
      <section
        className="mb-6 flex flex-col gap-3 rounded-xl border border-[#E4CE9D] bg-[#FFF9E9] p-4 text-sm text-[#493916] sm:flex-row sm:items-center sm:justify-between"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Email verification pending</p>
            <p className="mt-1">{emailCopy} Your dashboard remains available.</p>
            {account.role === "seller" && (
              <p className="mt-1">
                Seller verification status:{" "}
                {(account.sellerVerificationStatus ?? "DRAFT").replaceAll("_", " ").toLowerCase()}.
              </p>
            )}
            {account.role === "wholesale-buyer" && (
              <p className="mt-1">
                Business verification status:{" "}
                {(account.businessVerificationStatus ?? "PENDING").replaceAll("_", " ").toLowerCase()}.
              </p>
            )}
            {(account.role === "seller" || account.role === "wholesale-buyer") && (
              <p className="mt-1">
                You can complete your profile and upload verification documents while email review
                is pending.
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {(account.role === "seller" || account.role === "wholesale-buyer") && (
            <SellerDocumentUpload
              fileInput={fileInput}
              documentType={documentType}
              setDocumentType={setDocumentType}
              uploading={uploading}
              uploadDocument={uploadDocument}
            />
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void resend()}
            className="min-h-10 rounded-full border border-[#B89552] px-4 font-medium disabled:opacity-60"
          >
            {sending ? "Sending…" : "Resend verification"}
          </button>
        </div>
      </section>
    );
  }

  // Seller verification status banner — shown for every non-APPROVED status
  if (account.role === "seller" && account.sellerVerificationStatus !== "APPROVED") {
    const status = account.sellerVerificationStatus ?? "DRAFT";
    const cfg = SELLER_STATUS_CONFIG[status] ?? SELLER_STATUS_CONFIG["DRAFT"];
    if (!cfg) return null;
    const StatusIcon = cfg.icon;
    const canSubmit = ["DRAFT", "REJECTED", "ADDITIONAL_INFORMATION_REQUIRED"].includes(status);
    const canUpload = ["DRAFT", "REJECTED", "ADDITIONAL_INFORMATION_REQUIRED"].includes(status);

    return (
      <section
        className={cn(
          "mb-6 flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between",
          cfg.borderClass,
          cfg.bgClass,
        )}
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <StatusIcon
            className={cn("mt-0.5 size-5 shrink-0", cfg.iconClass)}
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">{cfg.heading}</p>
            <p className="mt-1 text-xs opacity-80">{cfg.body}</p>
            <p className="mt-1 text-xs opacity-60">
              Identity review and artisan or business approval are separate steps. Upload the
              required identity, business, origin, or certification documents before submitting.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {canUpload && (
            <SellerDocumentUpload
              fileInput={fileInput}
              documentType={documentType}
              setDocumentType={setDocumentType}
              uploading={uploading}
              uploadDocument={uploadDocument}
            />
          )}
          {canSubmit && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitSeller()}
              className="min-h-10 shrink-0 rounded-full bg-[#252525] px-4 font-medium text-white disabled:opacity-60"
            >
              {submitting ? "Submitting…" : "Submit seller application"}
            </button>
          )}
        </div>
      </section>
    );
  }

  // Wholesale buyer verification banner
  if (account.role === "wholesale-buyer" && account.businessVerificationStatus !== "APPROVED") {
    return (
      <section
        className="mb-6 flex items-start gap-3 rounded-xl border border-[#D8D2C7] bg-white p-4 text-sm"
        aria-live="polite"
      >
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[#987127]" aria-hidden="true" />
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">
              Business verification:{" "}
              {(account.businessVerificationStatus ?? "PENDING").replaceAll("_", " ").toLowerCase()}
            </p>
            <p className="mt-1 text-muted-foreground">
              Email and business identity are separate checks. Business approval is required for
              restricted wholesale features and negotiated terms; credit and payment terms require
              separate approval.
            </p>
          </div>
          <SellerDocumentUpload
            fileInput={fileInput}
            documentType={documentType}
            setDocumentType={setDocumentType}
            uploading={uploading}
            uploadDocument={uploadDocument}
          />
        </div>
      </section>
    );
  }

  return null;
}

function SellerDocumentUpload({
  fileInput,
  documentType,
  setDocumentType,
  uploading,
  uploadDocument,
}: {
  fileInput: RefObject<HTMLInputElement | null>;
  documentType: string;
  setDocumentType: (value: string) => void;
  uploading: boolean;
  uploadDocument: (file?: File) => Promise<void>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <select
        aria-label="Verification document type"
        value={documentType}
        onChange={(event) => setDocumentType(event.currentTarget.value)}
        className="min-h-10 rounded-full border border-[#D8D2C7] bg-white px-3 text-xs"
      >
        <option value="ID_DOCUMENT">Identity</option>
        <option value="BUSINESS_REGISTRATION">Business</option>
        <option value="TAX_IDENTIFICATION">Tax</option>
        <option value="EXPORT_LICENSE">Export license</option>
        <option value="PRODUCT_CERTIFICATION">Certification</option>
        <option value="OTHER">Other</option>
      </select>
      <input
        ref={fileInput}
        className="sr-only"
        type="file"
        accept=".pdf,image/jpeg,image/png,image/webp"
        onChange={(event) => void uploadDocument(event.currentTarget.files?.[0])}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => fileInput.current?.click()}
        className="min-h-10 rounded-full border border-[#D8D2C7] bg-white px-4 font-medium disabled:opacity-60"
      >
        {uploading ? "Uploading…" : "Upload document"}
      </button>
    </div>
  );
}
