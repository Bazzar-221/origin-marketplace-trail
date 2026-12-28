/**
 * DatabaseProductCard
 *
 * Renders a database-backed product listing (PublicListing) using the exact
 * same visual design as ProductListingCard in ProductCard.tsx — the same card
 * used by the "A Few Finds to Discover" section on the home page.
 *
 * Card structure, Tailwind classes, colors, spacing, border, shadow, hover
 * effects, and the Add to Cart animation are intentionally identical to the
 * reference component.  Only the data shape differs (PublicListing vs. the
 * static-catalog Product type).
 */

import { BadgeCheck, Heart, Package, Star } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import {
  ShoppingActionContent,
  shoppingActionClass,
} from "@/components/shop/ShoppingActionContent";
import { Button } from "@/components/ui/button";
import type { PublicListing } from "@/lib/public-profiles-api";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

function formatReviewCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

export function DatabaseProductCard({
  product,
  layout = "grid",
}: {
  product: PublicListing;
  layout?: "grid" | "list";
}) {
  const { addToCart, wishlist, toggleWishlist, formatMinorPrice } = useShop();
  const wished = wishlist.includes(product.id);
  const list = layout === "list";

  const primaryImage =
    product.images.find((img) => img.isPrimary)?.url ?? product.images[0]?.url;

  const sellerVerified = product.seller.verificationStatus === "APPROVED";

  return (
    <article
      className={cn(
        "group flex overflow-hidden rounded-xl border border-border bg-card shadow-card",
        list ? "flex-row" : "flex-col",
      )}
    >
      {/* ── Image ─────────────────────────────────────────────────────────── */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden",
          list ? "w-36 sm:w-52" : "aspect-4/3 w-full",
        )}
      >
        <Link
          to="/products/$productId"
          params={{ productId: product.id }}
          aria-label={`View ${product.name}`}
          className="block size-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {primaryImage ? (
            <img
              src={primaryImage}
              alt={product.name}
              width={900}
              height={675}
              loading="lazy"
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span className="grid size-full place-items-center bg-muted text-muted-foreground">
              <Package aria-hidden="true" className="size-10 opacity-40" />
            </span>
          )}
        </Link>

        {/* Verified seller badge — matches ProductListingCard with showTrustSignals */}
        {sellerVerified && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-semibold text-emerald-800">
            <BadgeCheck className="size-3.5" />
            Verified Seller
          </span>
        )}

        {/* Wishlist button */}
        <button
          type="button"
          aria-pressed={wished}
          aria-label={
            wished
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          onClick={() => {
            const added = toggleWishlist(product.id);
            toast(added ? "Saved to your wishlist" : "Removed from your wishlist");
          }}
          className="absolute top-2 right-2 flex size-8 cursor-pointer items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <Heart
            className={cn("size-4", wished && "fill-destructive text-destructive")}
          />
        </button>
      </div>

      {/* ── Info ──────────────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col p-3">
        {/* Product name */}
        <h3 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold">
          <Link
            to="/products/$productId"
            params={{ productId: product.id }}
            className="rounded-sm hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {product.name}
          </Link>
        </h3>

        {/* Brand — mirrors the brand link in ProductListingCard */}
        {product.brand?.slug && product.brand.name && (
          <p className="mt-1 truncate text-xs text-muted-foreground">
            Brand:{" "}
            <Link
              to="/brands/$slug"
              params={{ slug: product.brand.slug }}
              search={{ brand: undefined }}
              className="font-medium hover:underline"
            >
              {product.brand.name}
            </Link>
          </p>
        )}

        {/* Seller */}
        <p className="mt-1 truncate text-[13px] text-muted-foreground">
          Sold by:{" "}
          {product.seller.slug ? (
            <Link
              to="/sellers/$slug"
              params={{ slug: product.seller.slug }}
              className="font-medium hover:underline"
            >
              {product.seller.displayName || product.seller.businessName}
            </Link>
          ) : (
            <span>
              {product.seller.displayName ||
                product.seller.businessName ||
                "Seller details unavailable"}
            </span>
          )}
        </p>

        {/* Rating */}
        {product.rating != null && product.rating.averageRating != null && (
          <p className="mt-1 flex items-center gap-1 text-[13px]">
            <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
            <span className="font-medium">
              {product.rating.averageRating.toFixed(1)}
            </span>
            <span className="text-muted-foreground">
              ({formatReviewCount(product.rating.count)})
            </span>
          </p>
        )}

        {/* Origin / category — matches "Origin: …" line in ProductListingCard */}
        {product.category?.name && (
          <p className="mt-1 text-xs text-muted-foreground">
            Category: {product.category.name}
          </p>
        )}

        {/* Price */}
        <p className="mt-1.5 text-base font-bold">{formatMinorPrice(product.retailPriceMinorUnits ?? product.wholesalePriceMinorUnits ?? "0", product.priceCurrency || "USD")}</p>

        {/* Add to Cart — identical button variant and animation as reference */}
        <Button
          variant="gold"
          className={cn(
            shoppingActionClass,
            "mt-3",
            list ? "w-full sm:w-44" : "w-full",
          )}
          onClick={() => {
            void addToCart(product.id)
              .then(() => toast.success(`${product.name} added to cart`))
              .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not add item to cart."));
          }}
        >
          <ShoppingActionContent>Add to Cart</ShoppingActionContent>
        </Button>
      </div>
    </article>
  );
}
