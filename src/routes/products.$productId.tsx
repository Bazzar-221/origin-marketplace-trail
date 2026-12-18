import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, Star } from "lucide-react";
import { toast } from "sonner";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import {
  ShoppingActionContent,
  shoppingActionClass,
} from "@/components/shop/ShoppingActionContent";
import { VerifiedBadge } from "@/components/shop/VerifiedBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import { products } from "@/data/catalog";
import { formatPrice } from "@/lib/currency";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";
import { useAccount } from "@/lib/account-context";
import { useEffect } from "react";

export const Route = createFileRoute("/products/$productId")({
  head: ({ params }) => {
    const product = products.find((item) => item.id === params.productId);
    return {
      meta: [
        { title: product ? `${product.name} | ORIGIN` : "Product not found | ORIGIN" },
        {
          name: "description",
          content: product
            ? `${product.name}, listed by ${product.merchant} on ORIGIN.`
            : "This ORIGIN product could not be found.",
        },
      ],
    };
  },
  component: ProductPage,
});

function ProductPage() {
  const { productId } = Route.useParams();
  const { currency, addToCart, wishlist, toggleWishlist } = useShop();
  const { account, updateProfile } = useAccount();
  const product = products.find((item) => item.id === productId);

  useEffect(() => {
    if (!account || !product) return;
    const ids = account.recentlyViewedIds ?? [];
    if (ids[0] !== product.id) {
      updateProfile({
        recentlyViewedIds: [product.id, ...ids.filter((id) => id !== product.id)].slice(0, 12),
      });
    }
  }, [account, product, updateProfile]);

  if (!product) {
    return (
      <PageShell title="Product not found" intro="This item is not in the current catalogue.">
        <Link to="/marketplace" className={buttonVariants({ variant: "default" })}>
          Browse the marketplace
        </Link>
      </PageShell>
    );
  }

  const wished = wishlist.includes(product.id);

  return (
    <PageShell eyebrow="ORIGIN marketplace" title={product.name}>
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
        <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-card">
          <img
            src={product.image}
            alt={product.name}
            width={900}
            height={675}
            fetchPriority="high"
            className="aspect-4/3 w-full object-cover"
          />
          <VerifiedBadge label={product.badge} className="absolute top-3 left-3" />
        </div>
        <div className="flex flex-col items-start">
          <p className="text-sm text-muted-foreground">Listed by {product.merchant}</p>
          <p className="mt-3 flex items-center gap-1.5 text-sm">
            <Star className="size-4 fill-gold text-gold" aria-hidden="true" />
            <span className="font-semibold">{product.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">
              ({product.reviews.toLocaleString()} reviews)
            </span>
          </p>
          <p className="mt-5 text-2xl font-bold">{formatPrice(product.priceUsd, currency)}</p>
          <p className="mt-2 text-sm text-muted-foreground">{product.shipping}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {product.certifications.map((certification) => (
              <span
                key={certification}
                className="rounded-full border border-border bg-card px-3 py-1 text-xs"
              >
                {certification}
              </span>
            ))}
          </div>
          <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row">
            <Button
              variant="gold"
              className={cn(shoppingActionClass, "flex-1")}
              onClick={() => {
                addToCart(product.id);
                toast.success(`${product.name} added to cart`);
              }}
            >
              <ShoppingActionContent>Add to Cart</ShoppingActionContent>
            </Button>
            <Button
              variant="outlineGold"
              className="h-11"
              aria-pressed={wished}
              onClick={() => {
                const added = toggleWishlist(product.id);
                toast(added ? "Saved to your wishlist" : "Removed from your wishlist");
              }}
            >
              <Heart
                className={cn(wished && "fill-destructive text-destructive")}
                aria-hidden="true"
              />
              {wished ? "Saved" : "Add to Wishlist"}
            </Button>
          </div>
          <div className="mt-6 w-full">
            <DemoNote>
              Product details, ratings, certifications, and shipping estimates are illustrative
              catalogue data.
            </DemoNote>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
