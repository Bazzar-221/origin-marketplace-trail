import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { PageShell } from "@/components/site/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  fetchOrder,
  fetchChapaPaymentMethods,
  verifyPayment,
  initPayment,
  paymentCountryCode,
  cancelOrder,
  formatMinor,
  majorAmountToMinor,
  orderStatusLabel,
  orderStatusClass,
  type Order,
} from "@/lib/cart-api";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";
import { pageMeta } from "@/lib/seo";

const searchSchema = z.object({
  paymentId: z.string().optional(),
  payment: z.enum(["success", "pending"]).optional(),
});

export const Route = createFileRoute("/orders/$orderId")({
  validateSearch: searchSchema,
  head: () => pageMeta("Order Detail", "View your ORIGIN order status and details."),
  component: OrderDetailPage,
});

function PaymentResultBanner({
  paymentId,
  onVerified,
  onRetry,
}: {
  paymentId: string;
  onVerified: () => void;
  onRetry: () => void;
}) {
  const [status, setStatus] = useState<"loading" | "success" | "failed" | "pending">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    verifyPayment(paymentId)
      .then((result) => {
        if (!mounted) return;
        if (result.verified) {
          setStatus("success");
          onVerified();
        } else if (result.status === "PENDING") {
          setStatus("pending");
        } else {
          setStatus("failed");
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setStatus("failed");
        setError(err instanceof Error ? err.message : "Could not verify payment.");
      });
    return () => {
      mounted = false;
    };
  }, [paymentId, onVerified]);

  if (status === "loading") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="text-sm">Verifying your payment…</p>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
        <CheckCircle2 className="size-5 shrink-0 text-green-700" aria-hidden="true" />
        <p className="text-sm font-semibold text-green-800">Payment confirmed! Your order is being processed.</p>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-gold/50 bg-gold-soft p-4">
        <Clock className="size-5 shrink-0 text-gold" aria-hidden="true" />
        <p className="text-sm">
          <strong>Payment is being processed.</strong> We'll email you once it's confirmed.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
      <AlertCircle className="size-5 shrink-0 text-destructive mt-0.5" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold text-destructive">Payment unsuccessful.</p>
        {error && <p className="text-sm text-destructive mt-0.5">{error}</p>}
        <Button onClick={onRetry} variant="outline" className="mt-3 h-8 rounded-full px-4 text-xs">
          Try again
        </Button>
      </div>
    </div>
  );
}

function OrderDetailPage() {
  const { orderId } = Route.useParams();
  const { paymentId, payment } = Route.useSearch();
  const { account } = useAccount();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [retryingPayment, setRetryingPayment] = useState(false);
  const [paymentRetryError, setPaymentRetryError] = useState("");

  function loadOrder() {
    setLoading(true);
    fetchOrder(orderId)
      .then((data) => {
        setOrder(data);
        setError("");
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load order.");
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (account) loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, account]);

  async function handleCancel() {
    if (!order) return;
    setCancelling(true);
    setCancelError("");
    try {
      const updated = await cancelOrder(order.id);
      setOrder(updated);
    } catch (err: unknown) {
      setCancelError(err instanceof Error ? err.message : "Could not cancel order.");
    } finally {
      setCancelling(false);
    }
  }

  async function handleRetryPayment() {
    if (!order) return;
    setRetryingPayment(true);
    setPaymentRetryError("");
    try {
      const countryCode = paymentCountryCode(account?.country ?? "");
      if (!countryCode) throw new Error("Set your payment country in your account profile before retrying checkout.");
      const shippingCountry = paymentCountryCode(order.address?.country ?? "");
      const methods = await fetchChapaPaymentMethods(countryCode, order.currency, Number(order.totalMinorUnits), shippingCountry);
      const paymentMethod = methods[0]?.slug;
      if (!paymentMethod) throw new Error("No Chapa payment methods are enabled for this order's country and currency.");
      const paymentInit = await initPayment(order.id, "chapa", undefined, crypto.randomUUID(), paymentMethod);
      window.location.assign(paymentInit.checkoutUrl);
    } catch (err: unknown) {
      setPaymentRetryError(err instanceof Error ? err.message : "Could not restart payment.");
      setRetryingPayment(false);
    }
  }

  if (!account) {
    return (
      <PageShell title="Order Detail">
        <p className="text-muted-foreground">
          <Link to="/account" className="underline">Sign in</Link> to view your orders.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell eyebrow="Your account" title="Order Detail">
      {/* Payment return banner */}
      {paymentId && (
        <div className="mb-6 max-w-xl">
          <PaymentResultBanner paymentId={paymentId} onVerified={loadOrder} onRetry={handleRetryPayment} />
        </div>
      )}
      {payment === "pending" && !paymentId && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-gold/50 bg-gold-soft p-4 max-w-xl">
          <Clock className="size-5 shrink-0 text-gold" aria-hidden="true" />
          <p className="text-sm">Payment is being processed. We'll update this page when confirmed.</p>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 py-10">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">Loading order…</p>
        </div>
      )}

      {error && !loading && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 max-w-xl">
          <AlertCircle className="size-5 shrink-0 text-destructive mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={loadOrder} className="mt-3 rounded-full">
              Retry
            </Button>
          </div>
        </div>
      )}

      {order && !loading && (
        <div className="max-w-2xl space-y-6">
          {/* Order header */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Order ID</p>
                <p className="font-mono text-sm font-semibold">{order.id}</p>
              </div>
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  orderStatusClass(order.status),
                )}
              >
                {orderStatusLabel(order.status)}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Placed</p>
                <p className="font-medium">
                  {new Date(order.placedAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="font-semibold">
                  {formatMinor(order.totalMinorUnits, order.currency)}
                </p>
              </div>
              {order.address && (
                <div>
                  <p className="text-xs text-muted-foreground">Ship to</p>
                  <p className="font-medium">
                    {order.address.city}, {order.address.country}
                  </p>
                </div>
              )}
            </div>
          </div>

          {order.status === "PENDING_PAYMENT" && (
            <div className="space-y-2">
              {paymentRetryError && <p role="alert" className="text-sm text-destructive">{paymentRetryError}</p>}
              <Button onClick={handleRetryPayment} disabled={retryingPayment} variant="gold" className="rounded-full">
                {retryingPayment && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Retry payment with Chapa
              </Button>
            </div>
          )}

          {/* Items by seller */}
          {order.sellerOrders.map((so) => (
            <div key={so.id} className="rounded-xl border border-border bg-card shadow-card overflow-hidden">
              <div className="border-b border-border bg-muted px-4 py-3 flex items-center justify-between gap-3">
                <p className="font-semibold text-sm">{so.sellerProfile.businessName}</p>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    orderStatusClass(so.status),
                  )}
                >
                  {orderStatusLabel(so.status)}
                </span>
              </div>
              <ul className="divide-y divide-border">
                {so.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 p-4">
                    <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                      <Link
                        to="/products/$productId"
                        params={{ productId: item.productId }}
                        className="block size-full"
                      >
                        <div className="size-full bg-muted" />
                      </Link>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="font-medium text-sm">{item.productNameSnapshot}</p>
                      <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                    </div>
                    <p className="shrink-0 font-semibold text-sm">
                      {item.transactionSubtotal && item.transactionCurrency
                        ? formatMinor(majorAmountToMinor(item.transactionSubtotal), item.transactionCurrency)
                        : formatMinor(item.subtotalMinorUnits, item.currency)}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="border-t border-border px-4 py-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-semibold">
                  {so.items.every((item) => item.transactionSubtotal && item.transactionCurrency === order.currency)
                    ? formatMinor(so.items.reduce((sum, item) => sum + BigInt(majorAmountToMinor(item.transactionSubtotal!)), 0n).toString(), order.currency)
                    : formatMinor(so.subtotalMinorUnits, so.currency)}
                </span>
              </div>
            </div>
          ))}

          {/* Cancel button */}
          {["PENDING_PAYMENT", "PAID", "PROCESSING"].includes(order.status) && (
            <div>
              {cancelError && (
                <p className="mb-2 text-sm text-destructive">{cancelError}</p>
              )}
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={cancelling}
                className="rounded-full"
              >
                {cancelling && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Cancel order
              </Button>
            </div>
          )}

          <Link
            to="/orders"
            className={cn(buttonVariants({ variant: "default" }), "rounded-full")}
          >
            Back to all orders
          </Link>
        </div>
      )}
    </PageShell>
  );
}
