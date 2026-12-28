import { BadgeCheck, Heart, Plane, Star } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import {
  ShoppingActionContent,
  shoppingActionClass,
} from "@/components/shop/ShoppingActionContent";
import { Button } from "@/components/ui/button";
import type { CategoryId, Product } from "@/data/catalog";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

export interface ProductCollectionCard {
  id: string;
  title: string;
  image: string;
  categoryIds: CategoryId[];
}

type ProductCardProps =
  | {
      variant: "collection";
      collection: ProductCollectionCard;
      fullBleed?: boolean | undefined;
    }
  | {
      variant?: "product";
      product: Product;
      layout?: "grid" | "list" | undefined;
      showTrustSignals?: boolean | undefined;
    };

function formatReviews(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

export function ProductCard(props: ProductCardProps) {
  if (props.variant === "collection") {
    return <CollectionCard collection={props.collection} fullBleed={props.fullBleed} />;
  }
  return (
    <ProductListingCard
      product={props.product}
      layout={props.layout}
      showTrustSignals={props.showTrustSignals}
    />
  );
}

function CollectionCard({
  collection,
  fullBleed = false,
}: {
  collection: ProductCollectionCard;
  fullBleed?: boolean | undefined;
}) {
  const search = { cat: collection.categoryIds };

  if (fullBleed) {
    return (
      <Link
        to="/marketplace"
        search={search}
        className="group relative block aspect-[3/4] w-full overflow-hidden rounded-2xl bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <img
          src={collection.image}
          alt=""
          width={900}
          height={1200}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent"
        />
        <span className="absolute bottom-5 left-5 z-10 right-5 font-display text-xl leading-tight font-semibold text-white drop-shadow-sm sm:text-2xl">
          {collection.title}
        </span>
      </Link>
    );
  }

  return (
    <Link
      to="/marketplace"
      search={search}
      className="group block focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
    >
      <div className="aspect-4/3 w-full overflow-hidden rounded-2xl bg-muted">
        <img
          src={collection.image}
          alt=""
          width={900}
          height={675}
          loading="lazy"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <span className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 font-semibold">
        {collection.title}
      </span>
    </Link>
  );
}

function ProductListingCard({
  product,
  layout = "grid",
  showTrustSignals = true,
}: {
  product: Product;
  layout?: "grid" | "list" | undefined;
  showTrustSignals?: boolean | undefined;
}) {
  const { formatPrice, addToCart, wishlist, toggleWishlist } = useShop();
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
          list ? "w-36 sm:w-52" : "aspect-4/3 w-full",
        )}
      >
        <Link
          to="/products/$productId"
          params={{ productId: product.id }}
          aria-label={`View ${product.name}`}
          className="block size-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <img
            src={product.image}
            alt={product.name}
            width={900}
            height={675}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>
        {showTrustSignals && product.verifiedSeller && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[10px] font-semibold text-emerald-800"><BadgeCheck className="size-3.5" />Verified Seller</span>
        )}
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
        <h3 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold">
          <Link
            to="/products/$productId"
            params={{ productId: product.id }}
            className="rounded-sm hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {product.name}
          </Link>
        </h3>
        {product.brandSlug && product.brandName && <p className="mt-1 truncate text-xs text-muted-foreground">Brand: <Link to="/brands/$slug" params={{ slug: product.brandSlug }} search={{ brand: undefined }} className="font-medium hover:underline">{product.brandName}</Link></p>}
        <p className="mt-1 truncate text-[13px] text-muted-foreground">Sold by: {product.sellerSlug && product.sellerName ? <Link to="/sellers/$slug" params={{ slug: product.sellerSlug }} className="font-medium hover:underline">{product.sellerName}</Link> : <span>Seller details unavailable</span>}</p>
        {showTrustSignals && product.liveReviewCount !== undefined && (
          <p className="mt-1 flex items-center gap-1 text-[13px]">
            <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
            <span className="font-medium">{product.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">({formatReviews(product.liveReviewCount)})</span>
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">Origin: {product.origin}</p>
        <p className="mt-1.5 text-base font-bold">{formatPrice(product.priceUsd)}</p>
        {showTrustSignals && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Plane className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
            <span className="truncate">{product.shipping}</span>
          </p>
        )}
        <Button
          variant="gold"
          className={cn(shoppingActionClass, "mt-3", list ? "w-full sm:w-44" : "w-full")}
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
