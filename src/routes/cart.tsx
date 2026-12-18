import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import {
  ShoppingActionContent,
  shoppingActionClass,
} from "@/components/shop/ShoppingActionContent";
import { Button, buttonVariants } from "@/components/ui/button";
import { products } from "@/data/catalog";
import { formatPrice } from "@/lib/currency";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cart")({
  head: () => cartHead(),
  component: Cart,
});

function cartHead() {
  return {
    meta: [
      { title: "Your Cart | ORIGIN" },
      { name: "description", content: "Review the Ethiopian products in your ORIGIN cart." },
      { property: "og:title", content: "Your Cart | ORIGIN" },
      { property: "og:description", content: "Review the Ethiopian products in your ORIGIN cart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  };
}

function Cart() {
  const { cart, setQuantity, currency } = useShop();
  const lines = products.flatMap((p) => {
    const qty = cart[p.id];
    return qty ? [{ product: p, qty }] : [];
  });
  const subtotal = lines.reduce((sum, { product, qty }) => sum + product.priceUsd * qty, 0);

  return (
    <PageShell title="Your Cart">
      {lines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-semibold">Your cart is empty.</p>
          <Link
            to="/marketplace"
            className={cn(buttonVariants({ variant: "default" }), "mt-4", shoppingActionClass)}
          >
            <ShoppingActionContent>Continue Shopping</ShoppingActionContent>
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="flex flex-col gap-3">
            {lines.map(({ product, qty }) => (
              <li
                key={product.id}
                className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-card p-3 shadow-card sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:items-center"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  width={900}
                  height={675}
                  loading="lazy"
                  className="aspect-square w-full rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <h2 className="font-sans text-sm font-semibold">{product.name}</h2>
                  <p className="text-[13px] text-muted-foreground">by {product.merchant}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Variant: not specified in the demo catalog
                  </p>
                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="text-xs text-muted-foreground">
                      Unit price: {formatPrice(product.priceUsd, currency)}
                    </p>
                    <p className="text-sm font-bold">
                      Line total: {formatPrice(product.priceUsd * qty, currency)}
                    </p>
                  </div>
                </div>
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Decrease quantity of ${product.name}`}
                    onClick={() => setQuantity(product.id, qty - 1)}
                  >
                    <Minus />
                  </Button>
                  <span
                    className="w-6 text-center text-sm font-semibold"
                    aria-label={`Quantity ${qty}`}
                  >
                    {qty}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Increase quantity of ${product.name}`}
                    onClick={() => setQuantity(product.id, qty + 1)}
                  >
                    <Plus />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => setQuantity(product.id, 0)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <aside className="self-start rounded-xl border border-border bg-card p-5 shadow-card">
            <h2 className="font-sans text-base font-semibold">Order summary</h2>
            <p className="mt-3 flex justify-between text-sm">
              <span>Subtotal</span>
              <span className="font-bold">{formatPrice(subtotal, currency)}</span>
            </p>
            <div className="mt-4 space-y-3 border-y border-border py-3 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Shipping</span>
                <span className="text-right font-medium">Not calculated</span>
              </div>
              <p className="leading-5 text-muted-foreground">
                Carrier rates and delivery estimates are unavailable until a destination and
                shipping integration are configured.
              </p>
            </div>
            <p className="mt-3 flex justify-between gap-3 text-sm">
              <span>Order total before shipping and taxes</span>
              <span className="shrink-0 font-bold">{formatPrice(subtotal, currency)}</span>
            </p>
            <Button className="mt-4 w-full" disabled>
              Proceed to Checkout
            </Button>
            <div className="mt-3">
              <DemoNote>
                Checkout is unavailable because payment and shipping services are not connected.
              </DemoNote>
            </div>
            <div className="mt-4">
              <Link
                to="/marketplace"
                className={cn(
                  buttonVariants({ variant: "default" }),
                  shoppingActionClass,
                  "w-full",
                )}
              >
                <ShoppingActionContent>Continue Shopping</ShoppingActionContent>
              </Link>
            </div>
          </aside>
        </div>
      )}
    </PageShell>
  );
}
