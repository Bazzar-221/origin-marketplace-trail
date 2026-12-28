import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { fetchOrder, fetchPayment, verifyPayment } from "@/lib/cart-api";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";
import { pageMeta } from "@/lib/seo";

const searchSchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
});

export const Route = createFileRoute("/checkout/payment-return")({
  validateSearch: searchSchema,
  head: () => pageMeta("Payment return", "Check your ORIGIN order payment status."),
  component: PaymentReturnPage,
});

type Result = "loading" | "success" | "pending" | "failed";

function PaymentReturnPage() {
  const { orderId, paymentId } = Route.useSearch();
  const { account } = useAccount();
  const [result, setResult] = useState<Result>("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!account) return;
    let active = true;
    setResult("loading");
    setError("");

    void (async () => {
      try {
        const [order, payment] = await Promise.all([
          fetchOrder(orderId),
          fetchPayment(paymentId),
        ]);
        if (payment.orderId !== order.id) throw new Error("This payment does not belong to the requested order.");
        const verified = await verifyPayment(paymentId);
        // Reload the order only after the backend has verified the payment.
        await fetchOrder(order.id);
        if (active) setResult(verified.verified ? "success" : verified.status === "PENDING" ? "pending" : "failed");
      } catch (cause) {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Could not retrieve payment status.");
        setResult("failed");
      }
    })();

    return () => { active = false; };
  }, [account, orderId, paymentId]);

  if (!account) {
    return <PageShell title="Payment return"><p className="text-muted-foreground">Sign in to securely check your payment status.</p><Link to="/account" className="mt-4 inline-block underline">Sign in</Link></PageShell>;
  }

  const statusContent = result === "loading"
    ? <><Loader2 className="size-5 animate-spin" aria-hidden="true" /><p>Checking your payment with ORIGIN…</p></>
    : result === "success"
      ? <><CheckCircle2 className="size-5 text-green-700" aria-hidden="true" /><p>Payment confirmed by the payment provider.</p></>
      : result === "pending"
        ? <><Clock className="size-5 text-gold" aria-hidden="true" /><p>Payment is still processing. You can check this order again shortly.</p></>
        : <><AlertCircle className="size-5 text-destructive" aria-hidden="true" /><p>{error || "Payment was not confirmed. Your order remains available for review."}</p></>;

  return (
    <PageShell eyebrow="Secure payment status" title="Payment return">
      <div className="flex max-w-xl items-start gap-3 rounded-xl border border-border bg-card p-4" role="status">
        {statusContent}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Order reference: {orderId}</p>
      <Link
        to="/orders/$orderId"
        params={{ orderId }}
        search={{ paymentId, payment: "pending" }}
        className={cn(buttonVariants({ variant: "gold" }), "mt-5 rounded-full")}
      >
        View order status
      </Link>
    </PageShell>
  );
}
