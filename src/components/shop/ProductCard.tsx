import { BadgeCheck, Heart, Plane, ShoppingCart, Star } from "lucide-react";
import { toast } from "sonner";

import { VerifiedBadge } from "@/components/shop/VerifiedBadge";
import { Button } from "@/components/ui/button";
import type { Product } from "@/data/catalog";
import { formatPrice } from "@/lib/currency";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

function formatReviews(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

export function ProductCard({
  product,
  layout = "grid",
}: {
  product: Product;
  layout?: "grid" | "list";
}) {
  const { currency, addToCart, wishlist, toggleWishlist } = useShop();
  const wished = wishlist.includes(product.id);
  const list = layout === "list";

  return (
    <article
      className={cn(
        "group flex overflow-hidden rounded-xl border border-border bg-card shadow-card",
        list ? "flex-row" : "flex-col",
      )}
    >
      <div
        className={cn(
          "relative shrink-0 overflow-hidden",
          list ? "w-36 sm:w-52" : "aspect-[4/3] w-full",
        )}
      >
        <img
          src={product.image}
          alt={product.name}
          width={900}
          height={675}
          loading="lazy"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <VerifiedBadge label={product.badge} className="absolute top-2 left-2" />
        <button
          type="button"
          aria-pressed={wished}
          aria-label={
            wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`
          }
          onClick={() => {
            const added = toggleWishlist(product.id);
            toast(added ? "Saved to your wishlist" : "Removed from your wishlist");
          }}
          className="absolute top-2 right-2 flex size-8 cursor-pointer items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <Heart className={cn("size-4", wished && "fill-destructive text-destructive")} />
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-3">
        <h3 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold">{product.name}</h3>
        <p className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground">
          <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Verified merchant" />
          <span className="truncate">by {product.merchant}</span>
        </p>
        <p className="mt-1 flex items-center gap-1 text-[13px]">
          <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
          <span className="font-medium">{product.rating.toFixed(1)}</span>
          <span className="text-muted-foreground">({formatReviews(product.reviews)})</span>
        </p>
        <p className="mt-1.5 text-base font-bold">{formatPrice(product.priceUsd, currency)}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Plane className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
          <span className="truncate">{product.shipping}</span>
        </p>
        <Button
          variant="gold"
          className={cn("mt-3", list ? "w-full sm:w-44" : "w-full")}
          onClick={() => {
            addToCart(product.id);
            toast.success(`${product.name} added to cart`);
          }}
        >
          <ShoppingCart aria-hidden="true" />
          Add to Cart
        </Button>
      </div>
    </article>
  );
}
