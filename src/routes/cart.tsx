import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/site/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { updateDbCartItem, removeDbCartItem } from "@/lib/cart-api";
import { useShop } from "@/lib/shop-context";
import { useAccount } from "@/lib/account-context";
import { conversionNotice } from "@/lib/currency";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your Cart | ORIGIN" },
      { name: "description", content: "Review the Ethiopian products in your ORIGIN cart." },
      { property: "og:title", content: "Your Cart | ORIGIN" },
      { property: "og:description", content: "Review the Ethiopian products in your ORIGIN cart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Cart,
});

function CartSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-3">
        {[1, 2].map((n) => (
          <div key={n} className="animate-pulse rounded-xl border border-border bg-card p-3 h-32" />
        ))}
      </div>
      <div className="animate-pulse rounded-xl border border-border bg-card p-5 h-64" />
    </div>
  );
}

function Cart() {
  const { account, requestMyEmailVerification } = useAccount();
  const { dbCart, dbCartLoading, dbCartError, refreshCart, cart, currency, currencyRate, currencyRateLoading, currencyRateError, formatMinorPrice } = useShop();
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<string | null>(null);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());

  async function handleUpdate(itemId: string, qty: number) {
    setUpdatingIds((prev) => new Set(prev).add(itemId));
    try {
      await updateDbCartItem(itemId, qty);
      await refreshCart();
    } catch {
      toast.error("Could not update cart. Please try again.");
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }

  async function handleRemove(itemId: string, name: string) {
    setUpdatingIds((prev) => new Set(prev).add(itemId));
    try {
      await removeDbCartItem(itemId);
      await refreshCart();
      toast.success(`${name} removed from cart`);
    } catch {
      toast.error("Could not remove item. Please try again.");
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }

  async function handleResendVerification() {
    setVerifyLoading(true);
    try {
      const result = await requestMyEmailVerification();
      if (result === "already-verified") {
        setVerifyStatus("Your email is already verified. Refresh the page.");
      } else if (result === "confirmed") {
        setVerifyStatus("Verification email sent — check your inbox.");
      } else {
        setVerifyStatus("Could not send email. Try again shortly.");
      }
    } catch {
      setVerifyStatus("Could not send email. Please try again.");
    } finally {
      setVerifyLoading(false);
    }
  }

  // ── Guest view ──────────────────────────────────────────────────────────────
  if (!account) {
    const guestItemCount = Object.values(cart).reduce((sum, n) => sum + n, 0);
    return (
      <PageShell title="Your Cart">
        <div className="max-w-lg space-y-4">
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="font-semibold">Sign in to save your cart and check out.</p>
            {guestItemCount > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                You have {guestItemCount} {guestItemCount === 1 ? "item" : "items"} in your session.
                Sign in to keep them and proceed to checkout.
              </p>
            )}
            <Link
              to="/account"
              className={cn(buttonVariants({ variant: "default" }), "mt-5 inline-block rounded-full px-6")}
            >
              Sign in to your account
            </Link>
          </div>
          <Link
            to="/marketplace"
            className={cn(buttonVariants({ variant: "outline" }), "rounded-full")}
          >
            Continue shopping
          </Link>
        </div>
      </PageShell>
    );
  }

  // ── Authenticated buyer: loading ─────────────────────────────────────────────
  if (dbCartLoading && !dbCart) {
    return (
      <PageShell title="Your Cart">
        <CartSkeleton />
      </PageShell>
    );
  }

  const lines = dbCart?.items ?? [];
  const subtotal = lines.reduce(
    (sum, item) => sum + BigInt(item.product.wholesalePriceMinorUnits) * BigInt(item.quantity),
    0n,
  );
  const canCheckout = lines.length > 0 && account.emailVerified;

  return (
    <PageShell title="Your Cart">
      {/* Email verification banner */}
      {!account.emailVerified && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-gold/50 bg-gold-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-5 shrink-0 text-gold" aria-hidden="true" />
            <p className="text-sm">
              <strong>Verify your email</strong> to proceed to checkout.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1">
            <Button
              variant="outlineGold"
              size="sm"
              onClick={handleResendVerification}
              disabled={verifyLoading}
              className="shrink-0 rounded-full"
            >
              {verifyLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Resend verification email
            </Button>
            {verifyStatus && <p className="text-xs text-muted-foreground">{verifyStatus}</p>}
          </div>
        </div>
      )}

      {dbCartError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
          <p className="font-semibold">We couldn’t load your cart.</p>
          <p className="mt-1 text-sm text-muted-foreground">{dbCartError}</p>
          <Button variant="outline" className="mt-4" onClick={() => void refreshCart()}>
            Try again
          </Button>
        </div>
      ) : lines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-semibold">Your cart is empty.</p>
          <Link
            to="/marketplace"
            className={cn(buttonVariants({ variant: "default" }), "mt-4 rounded-full px-6")}
          >
            Continue shopping
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="flex flex-col gap-3">
            {lines.map((item) => {
              const primaryImg = item.product.images.find((img) => img.isPrimary) ?? item.product.images[0];
              const avail = item.product.inventory
                ? item.product.inventory.quantityOnHand - item.product.inventory.quantityReserved
                : Infinity;
              const isUpdating = updatingIds.has(item.id);
              const lowStock = isFinite(avail) && avail < 10;
              return (
                <li
                  key={item.id}
                  className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-card p-3 shadow-card sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:items-center"
                >
                  <Link to="/products/$productId" params={{ productId: item.productId }}>
                    {primaryImg ? (
                      <img
                        src={primaryImg.url}
                        alt={item.product.name}
                        width={192}
                        height={192}
                        loading="lazy"
                        className="aspect-square w-full rounded-lg object-cover"
                      />
                    ) : (
                      <div className="aspect-square w-full rounded-lg bg-muted" />
                    )}
                  </Link>
                  <div className="min-w-0">
                    <Link
                      to="/products/$productId"
                      params={{ productId: item.productId }}
                      className="font-sans text-sm font-semibold hover:text-primary"
                    >
                      {item.product.name}
                    </Link>
                    <p className="text-[13px] text-muted-foreground">
                      by {item.product.seller.businessName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Origin: {item.product.countryOfOrigin}
                    </p>
                    {item.variantId && item.product.variants.find((variant) => variant.id === item.variantId) && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Variation: {item.product.variants.find((variant) => variant.id === item.variantId)?.name}
                      </p>
                    )}
                    {lowStock && (
                      <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                        Only {avail} left
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="text-xs text-muted-foreground">
                        Unit: {formatMinorPrice(item.product.wholesalePriceMinorUnits, item.product.priceCurrency)}
                      </p>
                      <p className="text-sm font-bold">
                        {formatMinorPrice((BigInt(item.product.wholesalePriceMinorUnits) * BigInt(item.quantity)).toString(), item.product.priceCurrency)}
                      </p>
                    </div>
                  </div>
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Decrease quantity of ${item.product.name}`}
                      disabled={isUpdating}
                      onClick={() => handleUpdate(item.id, item.quantity - 1)}
                    >
                      <Minus />
                    </Button>
                    <span
                      className="w-6 text-center text-sm font-semibold"
                      aria-label={`Quantity ${item.quantity}`}
                    >
                      {isUpdating ? (
                        <Loader2 className="mx-auto size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        item.quantity
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Increase quantity of ${item.product.name}`}
                      disabled={isUpdating || item.quantity >= avail}
                      onClick={() => handleUpdate(item.id, item.quantity + 1)}
                    >
                      <Plus />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${item.product.name}`}
                      disabled={isUpdating}
                      onClick={() => handleRemove(item.id, item.product.name)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="self-start rounded-xl border border-border bg-card p-5 shadow-card">
            <h2 className="font-sans text-base font-semibold">Order summary</h2>
            <p className="mt-3 flex justify-between text-sm">
              <span>Subtotal</span>
              <span className="font-bold">{formatMinorPrice(subtotal.toString(), "USD")}</span>
            </p>
            <div className="mt-4 space-y-3 border-y border-border py-3 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Shipping</span>
                <span className="text-right font-medium text-muted-foreground">
                  Calculated at dispatch
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Taxes</span>
                <span className="text-right font-medium text-muted-foreground">Not included</span>
              </div>
            </div>
            <p className="mt-3 flex justify-between gap-3 text-sm">
              <span>Total before shipping</span>
              <span className="shrink-0 font-bold">{formatMinorPrice(subtotal.toString(), "USD")}</span>
            </p>
            {currency === "ETB" && <p className="mt-2 text-xs text-muted-foreground">{currencyRate ? conversionNotice(currencyRate.exchangeRate, currencyRate.lastUpdated, currencyRate.stale) : currencyRateLoading ? "Loading ExchangeRate-API rate…" : currencyRateError ?? "Exchange rate unavailable; ETB amounts are not calculated."}</p>}
            <Link
              to="/checkout"
              className={cn(
                buttonVariants({ variant: "default" }),
                "mt-4 h-11 w-full rounded-full",
                !canCheckout && "pointer-events-none opacity-50",
              )}
              aria-disabled={!canCheckout}
              tabIndex={canCheckout ? undefined : -1}
            >
              Proceed to Checkout
            </Link>
            {!account.emailVerified && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Verify your email to enable checkout.
              </p>
            )}
          </aside>
        </div>
      )}
    </PageShell>
  );
}
