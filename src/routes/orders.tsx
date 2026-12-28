import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { PageShell } from "@/components/site/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  fetchMyOrders,
  formatMinor,
  orderStatusLabel,
  orderStatusClass,
  type OrdersPage,
} from "@/lib/cart-api";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/orders")({
  head: () => pageMeta("Orders", "Track and review your ORIGIN orders."),
  component: OrdersPage,
});

function OrdersPage() {
  const { account } = useAccount();
  const [data, setData] = useState<OrdersPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  function load(p: number) {
    setLoading(true);
    fetchMyOrders(p)
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load orders.");
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (account) load(page);
    else setLoading(false);
  }, [account, page]);

  return (
    <PageShell
      eyebrow="Your account"
      title="Orders"
      intro="Your order history."
    >
      {!account && (
        <p className="text-muted-foreground">
          <Link to="/account" className="underline">Sign in</Link> to see your orders.
        </p>
      )}

      {account && loading && (
        <div className="flex items-center gap-3 py-10">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">Loading orders…</p>
        </div>
      )}

      {account && error && !loading && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 max-w-2xl">
          <AlertCircle className="size-5 shrink-0 text-destructive mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={() => load(page)} className="mt-3 rounded-full">
              Retry
            </Button>
          </div>
        </div>
      )}

      {account && data && !loading && data.items.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center max-w-xl">
          <p className="font-semibold">No orders yet.</p>
          <Link
            to="/marketplace"
            className={cn(buttonVariants({ variant: "default" }), "mt-4 rounded-full px-6")}
          >
            Explore the marketplace
          </Link>
        </div>
      )}

      {account && data && data.items.length > 0 && (
        <div className="max-w-2xl space-y-4">
          {data.items.map((order) => {
            const itemCount = order.sellerOrders.reduce((sum, so) => sum + so.items.length, 0);
            const preview = order.sellerOrders.flatMap((so) => so.items.slice(0, 2)).slice(0, 2);
            return (
              <Link
                key={order.id}
                to="/orders/$orderId"
                params={{ orderId: order.id }}
                className="block rounded-xl border border-border bg-card p-4 shadow-card transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">{order.id}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {new Date(order.placedAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}{" "}
                      · {itemCount} {itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
                      orderStatusClass(order.status),
                    )}
                  >
                    {orderStatusLabel(order.status)}
                  </span>
                </div>
                {preview.length > 0 && (
                  <p className="mt-2 text-sm text-muted-foreground line-clamp-1">
                    {preview.map((item) => item.productNameSnapshot).join(", ")}
                    {itemCount > preview.length && ` +${itemCount - preview.length} more`}
                  </p>
                )}
                <p className="mt-2 font-semibold text-sm">
                  {formatMinor(order.totalMinorUnits, order.currency)}
                </p>
              </Link>
            );
          })}

          {/* Pagination */}
          {data.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-full"
              >
                Previous
              </Button>
              <p className="text-sm text-muted-foreground">
                Page {page} of {data.totalPages}
              </p>
              <Button
                variant="outline"
                size="sm"
                disabled={page === data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-full"
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
