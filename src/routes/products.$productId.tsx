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
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";
import { useAccount } from "@/lib/account-context";
import { useEffect, useState } from "react";
import { fetchPublicProduct, type PublicProductDetail } from "@/lib/seller-api";
import { ApiError } from "@/lib/api-client";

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
  const { formatPrice, formatMinorPrice, addToCart, wishlist, toggleWishlist } = useShop();
  const { account, updateProfile } = useAccount();
  const product = products.find((item) => item.id === productId);
  const [backendProduct, setBackendProduct] = useState<PublicProductDetail | null>(null);
  const [backendError, setBackendError] = useState("");
  const [backendLoading, setBackendLoading] = useState(!product);

  useEffect(() => {
    if (product) { setBackendLoading(false); return; }
    let active = true;
    setBackendLoading(true);
    fetchPublicProduct(productId)
      .then((result) => { if (active) { setBackendProduct(result); setBackendError(""); } })
      .catch((error: unknown) => { if (active) setBackendError(error instanceof ApiError ? error.message : "This product could not be loaded."); })
      .finally(() => { if (active) setBackendLoading(false); });
    return () => { active = false; };
  }, [productId, product]);

  useEffect(() => {
    if (!account || !product) return;
    const ids = account.recentlyViewedIds ?? [];
    if (ids[0] !== product.id) {
      updateProfile({
        recentlyViewedIds: [product.id, ...ids.filter((id) => id !== product.id)].slice(0, 12),
      });
    }
  }, [account, product, updateProfile]);

  if (!product && backendLoading) {
    return <PageShell title="Loading product" intro="Loading the approved product listing from ORIGIN."><div className="animate-pulse rounded-xl bg-muted p-10" /></PageShell>;
  }

  if (!product && backendProduct) {
    const story = backendProduct.artisanStory && typeof backendProduct.artisanStory === "object" ? backendProduct.artisanStory : {};
    const listing = story["listingDetails"] && typeof story["listingDetails"] === "object" ? story["listingDetails"] as Record<string, unknown> : {};
    const origin = listing["origin"] && typeof listing["origin"] === "object" ? listing["origin"] as Record<string, unknown> : {};
    const images = [...(backendProduct.images ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const retail = backendProduct.retailPriceMinorUnits ? formatMinorPrice(backendProduct.retailPriceMinorUnits, backendProduct.priceCurrency) : null;
    return <PageShell eyebrow="ORIGIN marketplace" title={backendProduct.name}>
      <div className="grid gap-7 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3"><div className="aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-card">{images[0] ? <img src={images[0].url} alt={images[0].altText || backendProduct.name} className="size-full object-cover" /> : <div className="grid size-full place-items-center text-muted-foreground">No product image</div>}</div>{images.length > 1 && <div className="grid grid-cols-4 gap-2">{images.slice(1).map((image, index) => <img key={image.id ?? image.url} src={image.url} alt={image.altText || `${backendProduct.name} image ${index + 2}`} className="aspect-square w-full rounded-lg border border-border object-cover" />)}</div>}</div>
        <div><p className="text-sm text-muted-foreground">{backendProduct.category?.name ?? "ORIGIN marketplace"} · Origin: {backendProduct.countryOfOrigin}</p><div className="mt-3 flex flex-wrap gap-2"><VerifiedBadge label={backendProduct.seller.isActive && backendProduct.seller.verificationStatus === "APPROVED" ? "Verified Seller" : "Seller"} />{origin["provenanceStatus"] === "APPROVED" && <VerifiedBadge label="Verified Product Origin" />}</div><div className="mt-4 space-y-1 text-sm">{backendProduct.brand?.slug && <p>Brand: <Link to="/brands/$slug" params={{ slug: backendProduct.brand.slug }} search={{ brand: undefined }} className="font-medium underline-offset-2 hover:underline">{backendProduct.brand.name}</Link></p>}<p>Sold by: {backendProduct.seller.slug ? <Link to="/sellers/$slug" params={{ slug: backendProduct.seller.slug }} className="font-medium underline-offset-2 hover:underline">{backendProduct.seller.displayName || backendProduct.seller.businessName}</Link> : backendProduct.seller.displayName || backendProduct.seller.businessName}</p>{typeof origin["maker"] === "string" && <p>Made by: {typeof origin["makerProfileSlug"] === "string" ? <Link to="/artisans/$slug" params={{ slug: origin["makerProfileSlug"] }} className="font-medium underline-offset-2 hover:underline">{origin["maker"]}</Link> : <span>{origin["maker"]}</span>}</p>}</div><h2 className="mt-5 text-2xl font-bold">{retail ? `Retail ${retail}` : formatMinorPrice(backendProduct.wholesalePriceMinorUnits, backendProduct.priceCurrency)}</h2><p className="mt-2 text-sm text-muted-foreground">Wholesale {formatMinorPrice(backendProduct.wholesalePriceMinorUnits, backendProduct.priceCurrency)} · minimum order {backendProduct.moq}</p><p className="mt-4 whitespace-pre-wrap text-sm leading-6">{backendProduct.description}</p><div className="mt-5 grid gap-2 rounded-xl border border-border bg-card p-4 text-sm"><p><strong>Production lead time:</strong> {backendProduct.productionLeadDays} days</p>{backendProduct.weightGrams != null && <p><strong>Weight:</strong> {backendProduct.weightGrams} g</p>}{typeof origin["region"] === "string" && <p><strong>Region:</strong> {origin["region"]}</p>}</div>{backendProduct.attributes?.length ? <section className="mt-5"><h3 className="font-semibold">Product details</h3><dl className="mt-2 divide-y divide-border">{backendProduct.attributes.map((attribute) => <div key={attribute.id ?? attribute.name} className="flex justify-between gap-3 py-2 text-sm"><dt className="text-muted-foreground">{attribute.name}</dt><dd className="text-right">{attribute.value}</dd></div>)}</dl></section> : null}{backendProduct.certificationRecords?.length ? <section className="mt-5"><h3 className="font-semibold">Seller-submitted certifications</h3><div className="mt-2 flex flex-wrap gap-2">{backendProduct.certificationRecords.map((certification) => <span key={certification.id ?? certification.name} className="rounded-full border border-border px-3 py-1 text-xs">{certification.name} · seller-submitted, unverified</span>)}</div></section> : null}<p className="mt-5 rounded-xl bg-muted p-3 text-xs leading-5 text-muted-foreground">Product origin claims and seller-submitted certifications are not verified unless shown with their separate verification status.</p></div>
      </div>
    </PageShell>;
  }

  if (!product) {
    return (
      <PageShell title="Product not found" intro={backendError || "This item is not in the current catalogue."}>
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
          <p className="mt-5 text-2xl font-bold">{formatPrice(product.priceUsd)}</p>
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
                void addToCart(product.id)
                  .then(() => toast.success(`${product.name} added to cart`))
                  .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not add item to cart."));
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
