import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowDown,
  ChevronDown,
  Boxes,
  Coffee,
  Handshake,
  Heart,
  LayoutGrid,
  List,
  Search,
  Store,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import wholesaleImg from "@/assets/wholesale.jpg.asset.json";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { categories, makers, originOptions, products } from "@/data/catalog";
import type { CategoryId, MerchantType } from "@/data/catalog";
import { filterWholesaleProducts, type WholesaleCatalogFilters } from "@/lib/wholesale-catalog";
import { formatPrice } from "@/lib/currency";
import { pageMeta } from "@/lib/seo";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/wholesale")({
  head: () =>
    pageMeta(
      "Wholesale Sourcing",
      "Explore ORIGIN's public wholesale marketplace vision for sourcing products from Ethiopia. Trade orders, pricing, RFQs and export logistics are not live yet.",
    ),
  component: Wholesale,
});

const supplierOptions: { value: MerchantType; label: string }[] = [
  {
    value: "ette",
    label: "Enterprise partner (demo)",
  },
  {
    value: "brand",
    label: "Brand / manufacturer (demo)",
  },
  {
    value: "artisan",
    label: "Artisan maker (demo)",
  },
];

const buyerTypes: {
  title: string;
  description: string;
  categories: CategoryId[];
  icon: typeof Store;
}[] = [
  {
    title: "Retailers & boutiques",
    description: "Explore craft, textiles, leather and coffee listings.",
    categories: ["handicrafts", "textiles", "leather", "coffee"],
    icon: Store,
  },
  {
    title: "Cafés & restaurants",
    description: "Start with coffee products in the current demo catalog.",
    categories: ["coffee"],
    icon: Coffee,
  },
  {
    title: "Importers & distributors",
    description: "Browse the current product range and maker profiles.",
    categories: categories.map((category) => category.id),
    icon: Boxes,
  },
  {
    title: "Galleries & hospitality",
    description: "Explore artwork, craft, textile and leather listings.",
    categories: ["fine-art", "handicrafts", "textiles", "leather"],
    icon: Handshake,
  },
];

const collections: {
  title: string;
  description: string;
  categoryIds: CategoryId[];
  image: string;
}[] = [
  {
    title: "Ethiopian coffee",
    description: "Coffee listings in the current demo catalog.",
    categoryIds: ["coffee"],
    image: categories.find((category) => category.id === "coffee")!.image,
  },
  {
    title: "Artisan heritage",
    description: "Handicrafts from the public product catalog.",
    categoryIds: ["handicrafts"],
    image: categories.find((category) => category.id === "handicrafts")!.image,
  },
  {
    title: "Contemporary art",
    description: "Explore the fine-art category.",
    categoryIds: ["fine-art"],
    image: categories.find((category) => category.id === "fine-art")!.image,
  },
  {
    title: "Textile & leather",
    description: "Browse textile and leather listings.",
    categoryIds: ["textiles", "leather"],
    image: categories.find((category) => category.id === "textiles")!.image,
  },
];

const exportStages = [
  {
    title: "Discover & source",
    description: "Explore products and supplier profiles.",
  },
  {
    title: "Agree trade terms",
    description: "Confirm prices, quantities and product specifications.",
  },
  {
    title: "Prepare eligible orders",
    description: "Align packaging and documentation requirements.",
  },
  {
    title: "Coordinate consolidation",
    description: "Bring compatible supplier orders together where possible.",
  },
  {
    title: "Arrange export dispatch",
    description: "Coordinate shipping with available logistics partners.",
  },
];

const documentationItems = [
  {
    title: "Origin & producer",
    status: "Demo catalog details; not authoritative supplier records.",
  },
  {
    title: "Specifications & packaging",
    status: "Trade-grade specifications are not available yet.",
  },
  {
    title: "Certificates & approvals",
    status: "No applicable supplier certificates are validated here.",
  },
  {
    title: "Export documentation",
    status: "Availability and requirements must be confirmed per product.",
  },
];

function activeFilterCount(filters: WholesaleCatalogFilters) {
  return [
    filters.query?.trim(),
    filters.categories?.length,
    filters.origins?.length,
    filters.supplierTypes?.length,
    filters.certifications?.length,
    filters.minimumPrice,
    filters.maximumPrice,
    filters.maximumMoq,
    filters.availability,
  ].filter(Boolean).length;
}

function textileImgUrl() {
  return categories.find((category) => category.id === "textiles")!.image;
}

function paintingImgUrl() {
  return categories.find((category) => category.id === "fine-art")!.image;
}

function leatherImgUrl() {
  return categories.find((category) => category.id === "leather")!.image;
}

function basketImgUrl() {
  return categories.find((category) => category.id === "handicrafts")!.image;
}

function coffeeBeansImgUrl() {
  return categories.find((category) => category.id === "coffee")!.image;
}

function jebenaImgUrl() {
  return products.find((product) => product.id === "jebena-set")!.image;
}

function wholesaleImgUrl() {
  return wholesaleImg.url;
}

function Wholesale() {
  const { currency, wishlist, toggleWishlist } = useShop();
  const [filters, setFilters] = useState<WholesaleCatalogFilters>({});
  const [queryDraft, setQueryDraft] = useState("");
  const [tab, setTab] = useState<"all" | "bulk" | "samples" | "new" | "top" | "popular">("all");
  const [sort, setSort] = useState<
    "popular" | "name" | "price-low" | "price-high" | "newest" | "rating"
  >("popular");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [actionProduct, setActionProduct] = useState<(typeof products)[number] | null>(null);
  const [actionKind, setActionKind] = useState<"quote" | "bulk" | "sample" | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionQuantity, setActionQuantity] = useState(1);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const selectedBrandMaker = selectedBrand
    ? makers.find(
        (maker) =>
          selectedBrand.toLowerCase().includes(maker.name.toLowerCase()) ||
          maker.name.toLowerCase().includes(selectedBrand.toLowerCase()),
      )
    : undefined;
  const selectedBrandProducts = selectedBrand
    ? products.filter(
        (product) =>
          product.merchant === selectedBrand ||
          Boolean(
            selectedBrandMaker &&
            `${product.name} ${product.merchant}`
              .toLowerCase()
              .includes(selectedBrandMaker.shopQuery.toLowerCase()),
          ),
      )
    : [];
  const categoryCards = [
    { name: "Textiles & Fashion", image: textileImgUrl(), id: "textiles" as CategoryId },
    { name: "Home Decor", image: paintingImgUrl(), id: "fine-art" as CategoryId },
    { name: "Jewelry & Accessories", image: leatherImgUrl(), id: "leather" as CategoryId },
    { name: "Handicrafts", image: basketImgUrl(), id: "handicrafts" as CategoryId },
    { name: "Coffee & Beverages", image: coffeeBeansImgUrl(), id: "coffee" as CategoryId },
    { name: "Food & Spices", image: jebenaImgUrl(), id: "coffee" as CategoryId },
    { name: "Leather Goods", image: leatherImgUrl(), id: "leather" as CategoryId },
    { name: "More", image: wholesaleImgUrl(), id: "handicrafts" as CategoryId },
  ];

  const filteredProducts = useMemo(() => {
    let result = filterWholesaleProducts(products, {
      ...filters,
      sort: sort === "name" ? "name" : undefined,
      bulkDealsOnly: tab === "bulk" || undefined,
      samplesOnly: tab === "samples" || undefined,
    });
    if (tab === "new" || sort === "newest") {
      result = [...result].sort((a, b) => b.addedRank - a.addedRank);
    } else if (tab === "top" || sort === "rating") {
      result = [...result].sort((a, b) => b.rating - a.rating);
    } else if (sort === "price-low") {
      result = [...result].sort((a, b) => a.priceUsd - b.priceUsd);
    } else if (sort === "price-high") {
      result = [...result].sort((a, b) => b.priceUsd - a.priceUsd);
    } else if (sort === "popular") {
      result = [...result].sort((a, b) => b.reviews - a.reviews);
    }
    return result;
  }, [filters, sort, tab]);
  const matchingMakers = useMemo(() => {
    const needle = filters.query?.trim().toLowerCase();
    if (!needle) return [];
    return makers.filter((maker) =>
      `${maker.name} ${maker.craft} ${maker.location} ${maker.shopQuery}`
        .toLowerCase()
        .includes(needle),
    );
  }, [filters.query]);

  function toggleCategory(id: CategoryId) {
    setFilters((current) => ({ ...current, categories: toggleValue(current.categories, id) }));
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters((current) => ({ ...current, query: queryDraft.trim() || undefined }));
    document.getElementById("wholesale-catalog")?.scrollIntoView({ behavior: "smooth" });
  }

  function selectTab(next: typeof tab) {
    setTab(next);
    if (next === "new") setSort("newest");
    if (next === "top") setSort("rating");
    if (next === "popular") setSort("popular");
    if (next === "bulk" || next === "samples") {
      document.getElementById("wholesale-catalog")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function openAction(product: (typeof products)[number], kind: "quote" | "bulk" | "sample") {
    setActionProduct(product);
    setActionKind(kind);
    setActionError("");
    setActionQuantity(product.minimumOrderQuantity ?? 1);
  }

  function handleActionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(
      "This request was not sent. ORIGIN does not have an account system or quote/order API connected yet.",
    );
    toast.error("Request not sent: wholesale services are not connected.");
  }

  function resetFilters() {
    setFilters({});
    setQueryDraft("");
    setSort("popular");
    setTab("all");
  }

  return (
    <div className="bg-white">
      <section className="grid min-h-[320px] overflow-hidden bg-[#f7f3e8] lg:min-h-[400px] lg:grid-cols-2">
        <div className="relative flex flex-col justify-center px-4 py-10 sm:px-8 lg:py-14 lg:pl-[max(2rem,calc((100vw-1536px)/2+1.25rem))]">
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-0 w-2 bg-gold/35"
            style={{
              clipPath:
                "polygon(0 0,100% 0,100% 8%,40% 8%,40% 16%,100% 16%,100% 24%,40% 24%,40% 32%,100% 32%,100% 40%,40% 40%,40% 48%,100% 48%,100% 56%,40% 56%,40% 64%,100% 64%,100% 72%,40% 72%,40% 80%,100% 80%,100% 88%,40% 88%,40% 96%,100% 96%,100% 100%,0 100%)",
            }}
          />
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
            — B2B Wholesale
          </p>
          <h1 className="mt-2 max-w-xl font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            Source with Confidence.
            <br />
            Grow Your Business Globally.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-6 sm:text-base">
            Discover independent brands, request quotes, and place bulk orders — from Ethiopia and
            beyond.
          </p>
          <form
            id="wholesale-search"
            role="search"
            onSubmit={submitSearch}
            className="mt-6 flex h-12 max-w-[520px] items-center rounded-full bg-white pr-1.5 pl-4 shadow-sm"
          >
            <Search className="mr-3 size-5 shrink-0" aria-hidden="true" />
            <input
              aria-label="Search wholesale products, brands, or suppliers"
              value={queryDraft}
              onChange={(event) => setQueryDraft(event.target.value)}
              placeholder="Search wholesale products, brands or suppliers..."
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-full bg-primary px-5 text-sm font-semibold text-white"
            >
              Search
            </button>
          </form>
        </div>
        <div className="relative hidden lg:block">
          <img
            src={wholesaleImgUrl()}
            alt=""
            width={900}
            height={675}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-r from-[#f7f3e8]/30 to-transparent" />
        </div>
      </section>

      <section className="container-page max-w-none py-6 sm:py-8">
        <div className="mb-8 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5 lg:flex lg:items-center lg:justify-between lg:gap-6">
          <div>
            <p className="text-base font-semibold">Join ORIGIN</p>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">
              Access wholesale opportunities and grow your business globally.
            </p>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row lg:mt-0 lg:shrink-0">
            <Link
              to="/join"
              className="flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-white"
            >
              Sign up as Buyer
            </Link>
            <Link
              to="/sell"
              className="flex h-10 items-center justify-center rounded-full border border-primary px-5 text-sm font-semibold text-primary"
            >
              Sign up as Supplier
            </Link>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-end justify-between">
              <h2 className="font-display text-xl font-semibold sm:text-2xl">Browse Wholesale Categories</h2>
              <Link
                to="/marketplace"
                className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-primary sm:text-sm"
              >
                View all <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {categoryCards.map((category) => (
                <button
                  key={category.name}
                  type="button"
                  onClick={() => toggleCategory(category.id)}
                  className="min-w-0 text-center"
                >
                  <img
                    src={category.image}
                    alt=""
                    width={180}
                    height={110}
                    loading="lazy"
                    className={cn(
                      "aspect-16/9 w-full rounded-xl border border-border object-cover shadow-card transition-transform duration-300 hover:scale-[1.02]",
                      filters.categories?.includes(category.id) && "ring-2 ring-primary",
                    )}
                  />
                  <span className="mt-2 block min-h-10 text-xs leading-5 font-semibold sm:text-sm">
                    {category.name}
                  </span>
                </button>
              ))}
          </div>
        </div>

        <div className="mt-8">
          <div className="mb-2 flex items-end justify-between">
              <h2 className="font-display text-xl font-semibold sm:text-2xl">Featured Brands</h2>
              <Link
                to="/maker-stories"
                className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-primary sm:text-sm"
              >
                View all <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6">
              {makers.map((maker) => (
                <button
                  key={maker.slug}
                  type="button"
                  onClick={() => setSelectedBrand(maker.name)}
                  className="rounded-xl border border-border bg-card p-3 text-center shadow-card transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:p-4"
                >
                  <img
                    src={maker.image}
                    alt=""
                    width={96}
                    height={96}
                    className="mx-auto size-16 rounded-full object-cover sm:size-20"
                  />
                  <p className="mt-3 truncate text-xs font-semibold sm:text-sm">{maker.name}</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground sm:text-xs">{maker.location}</p>
                </button>
              ))}
          </div>
        </div>

        <div
          id="wholesale-catalog"
          className="mt-10 grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)] 2xl:grid-cols-[250px_minmax(0,1fr)_245px]"
        >
          <aside className="hidden lg:block">
            <div className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Filter Products</h3>
                <button type="button" onClick={resetFilters} className="text-xs font-semibold text-primary">
                  Clear all
                </button>
              </div>
              <details open className="mt-4">
                <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Product Categories <ChevronDown className="size-4" />
                </summary>
                <div className="mt-1">
                  {categories.map((category) => (
                    <label key={category.id} className="flex min-h-8 items-center gap-2 text-[13px]">
                      <input
                        type="checkbox"
                        checked={filters.categories?.includes(category.id) ?? false}
                        onChange={() => toggleCategory(category.id)}
                        className="size-4 accent-primary"
                      />
                      {category.shortName}
                    </label>
                  ))}
                </div>
              </details>
              <details className="border-t border-border">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Country of Origin <ChevronDown className="size-4" />
                </summary>
                {originOptions.map((origin) => (
                  <label key={origin} className="flex min-h-8 items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      checked={filters.origins?.includes(origin) ?? false}
                      onChange={() =>
                        setFilters((current) => ({
                          ...current,
                          origins: toggleValue(current.origins, origin),
                        }))
                      }
                      className="size-4 accent-primary"
                    />
                    {origin}
                  </label>
                ))}
              </details>
              <details className="border-t border-border">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Brand Type <ChevronDown className="size-4" />
                </summary>
                {supplierOptions.map((supplier) => (
                  <label key={supplier.value} className="flex min-h-8 items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      checked={filters.supplierTypes?.includes(supplier.value) ?? false}
                      onChange={() =>
                        setFilters((current) => ({
                          ...current,
                          supplierTypes: toggleValue(current.supplierTypes, supplier.value),
                        }))
                      }
                      className="size-4 accent-primary"
                    />
                    {supplier.label}
                  </label>
                ))}
              </details>
              <details className="border-t border-border">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Price Range <ChevronDown className="size-4" />
                </summary>
                <div className="flex gap-1 pb-2">
                  <label className="sr-only" htmlFor="wholesale-min-price">
                    Minimum price
                  </label>
                  <input
                    id="wholesale-min-price"
                    type="number"
                    min="0"
                    placeholder="Min USD"
                    value={filters.minimumPrice ?? ""}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        minimumPrice: event.target.value ? Number(event.target.value) : undefined,
                      }))
                    }
                    className="h-9 w-1/2 rounded-md border border-border px-2 text-xs"
                  />
                  <label className="sr-only" htmlFor="wholesale-max-price">
                    Maximum price
                  </label>
                  <input
                    id="wholesale-max-price"
                    type="number"
                    min="0"
                    placeholder="Max USD"
                    value={filters.maximumPrice ?? ""}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        maximumPrice: event.target.value ? Number(event.target.value) : undefined,
                      }))
                    }
                    className="h-9 w-1/2 rounded-md border border-border px-2 text-xs"
                  />
                </div>
              </details>
              <details className="border-t border-border">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  MOQ <ChevronDown className="size-4" />
                </summary>
                <label className="flex items-center gap-2 pb-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={filters.maximumMoq !== undefined}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        maximumMoq: event.target.checked ? 100 : undefined,
                      }))
                    }
                    className="size-4 accent-primary"
                  />
                  MOQ up to 100 (when listed)
                </label>
                <p className="pb-2 text-[11px] leading-4 text-muted-foreground">
                  MOQ is not provided for these demo listings.
                </p>
              </details>
              <details className="border-t border-border">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Certification <ChevronDown className="size-4" />
                </summary>
                {[...new Set(products.flatMap((product) => product.certifications))].map((cert) => (
                  <label key={cert} className="flex min-h-8 items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      checked={filters.certifications?.includes(cert) ?? false}
                      onChange={() =>
                        setFilters((current) => ({
                          ...current,
                          certifications: toggleValue(current.certifications, cert),
                        }))
                      }
                      className="size-4 accent-primary"
                    />
                    {cert}
                  </label>
                ))}
                <p className="pb-2 text-[11px] leading-4 text-muted-foreground">
                  Catalog labels are illustrative, not verified certifications.
                </p>
              </details>
              <details className="border-t border-border">
                <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  Availability <ChevronDown className="size-4" />
                </summary>
                {(["in-stock", "out-of-stock"] as const).map((availability) => (
                  <label key={availability} className="flex min-h-8 items-center gap-2 text-[13px]">
                    <input
                      type="radio"
                      name="wholesale-availability"
                      checked={filters.availability === availability}
                      onChange={() => setFilters((current) => ({ ...current, availability }))}
                      className="size-4 accent-primary"
                    />
                    {availability === "in-stock" ? "In stock" : "Out of stock"}
                  </label>
                ))}
                <p className="pb-2 text-[11px] leading-4 text-muted-foreground">
                  Stock data is not connected; unknown listings will not match.
                </p>
              </details>
              <button
                type="button"
                onClick={() => setHowItWorksOpen(true)}
                className="mt-2 flex items-center gap-2 text-left text-gold"
              >
                <div className="size-8 rotate-12 rounded-full border-2 border-gold/60" />
                <span className="text-sm font-bold">How ORIGIN Works</span>
              </button>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="mb-2 lg:hidden">
              <details className="rounded-lg border border-border bg-card p-3">
                <summary className="cursor-pointer text-xs font-semibold">
                  Filters{activeFilterCount(filters) ? ` (${activeFilterCount(filters)})` : ""}
                </summary>
                <div className="mt-3">
                  <FilterControls
                    filters={filters}
                    onChange={setFilters}
                    onReset={resetFilters}
                    resultCount={filteredProducts.length}
                  />
                </div>
              </details>
            </div>
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-border">
              {(
                [
                  ["all", "All Products"],
                  ["bulk", "Bulk Deals"],
                  ["samples", "Samples"],
                  ["new", "New Arrivals"],
                  ["top", "Top Rated"],
                  ["popular", "Most Popular"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => selectTab(id)}
                  className={cn(
                    "h-11 shrink-0 whitespace-nowrap px-3 text-xs sm:text-[13px]",
                    tab === id && "border-b-2 border-gold font-semibold",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-end gap-2">
              <span className="text-xs">Sort by:</span>
              <select
                value={sort}
                onChange={(event) =>
                  setSort(
                    event.target.value as
                      "popular" | "name" | "price-low" | "price-high" | "newest" | "rating",
                  )
                }
                className="h-9 rounded-md border border-border bg-card px-3 text-xs"
              >
                <option value="popular">Most Popular</option>
                <option value="name">Name</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="newest">Newest</option>
                <option value="rating">Top Rated</option>
              </select>
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setView("grid")}
                className={cn("p-1", view === "grid" ? "text-primary" : "text-muted-foreground")}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setView("list")}
                className={cn("p-1", view === "list" ? "text-primary" : "text-muted-foreground")}
              >
                <List className="size-4" />
              </button>
            </div>

            {matchingMakers.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs" role="status">
                <span className="font-semibold">Matching suppliers:</span>
                {matchingMakers.map((maker) => (
                  <Link
                    key={maker.slug}
                    to="/maker-stories"
                    hash={maker.slug}
                    className="rounded-full border border-border px-2 py-1 text-primary hover:bg-accent"
                  >
                    {maker.name}
                  </Link>
                ))}
              </div>
            )}

            {filteredProducts.length ? (
              <div
                className={cn(
                  "mt-4 grid gap-4",
                  view === "grid" ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4" : "grid-cols-1",
                )}
              >
                {filteredProducts.map((product) => (
                  <article
                    key={product.id}
                    className={cn(
                      "overflow-hidden rounded-xl border border-border bg-card shadow-card",
                      view === "list" && "flex",
                    )}
                  >
                    <div
                      className={cn(
                        "relative",
                        view === "grid" ? "aspect-4/3" : "aspect-4/3 w-36 shrink-0 sm:w-52",
                      )}
                    >
                      <Link
                        to="/products/$productId"
                        params={{ productId: product.id }}
                        aria-label={`View ${product.name}`}
                        className="block size-full"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          width={900}
                          height={675}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      </Link>
                      <button
                        type="button"
                        aria-label={
                          wishlist.includes(product.id)
                            ? `Remove ${product.name} from wishlist`
                            : `Save ${product.name} to wishlist`
                        }
                        aria-pressed={wishlist.includes(product.id)}
                        onClick={() => {
                          const added = toggleWishlist(product.id);
                          toast(added ? "Saved to your wishlist" : "Removed from your wishlist");
                        }}
                        className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-white/95 shadow-sm"
                      >
                        <Heart
                          className={cn(
                            "size-4",
                            wishlist.includes(product.id) && "fill-destructive text-destructive",
                          )}
                        />
                      </button>
                    </div>
                    <div className={cn("flex min-w-0 flex-1 flex-col p-3", view === "list" && "min-w-0 flex-1 sm:p-4")}>
                      <h3 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold">
                        <Link to="/products/$productId" params={{ productId: product.id }}>
                          {product.name}
                        </Link>
                      </h3>
                      <p className="mt-1 truncate text-[13px] text-muted-foreground">
                        by{" "}
                        <button
                          type="button"
                          onClick={() => setSelectedBrand(product.merchant)}
                          className="cursor-pointer text-left hover:text-primary hover:underline"
                        >
                          {product.merchant}
                        </button>
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <span aria-hidden="true">🇪🇹</span> {product.origin} ·{" "}
                        {product.rating.toFixed(1)} ★
                      </p>
                      <p className="mt-1.5 text-base font-bold">
                        {formatPrice(product.priceUsd, currency)} / piece
                      </p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        MOQ: {product.minimumOrderQuantity ?? "Not listed"} ·{" "}
                        {product.availability === "in-stock"
                          ? "In stock"
                          : product.availability === "out-of-stock"
                            ? "Out of stock"
                            : "Availability unknown"}
                      </p>
                      <button
                        type="button"
                        onClick={() => openAction(product, "quote")}
                        className="mt-3 h-10 w-full rounded-md bg-primary px-3 text-xs font-semibold text-white sm:text-sm"
                      >
                        Request a Quote
                      </button>
                      {product.sampleAvailable && (
                        <button
                          type="button"
                          onClick={() => openAction(product, "sample")}
                          className="mt-2 h-10 w-full rounded-md border border-border px-3 text-xs font-semibold sm:text-sm"
                        >
                          Request a Sample
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openAction(product, "bulk")}
                        className="mt-2 h-10 w-full rounded-md border border-primary px-3 text-xs font-semibold text-primary sm:text-sm"
                      >
                        Order in Bulk
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-2 rounded-lg border border-dashed p-10 text-center">
                <p className="text-sm font-semibold">
                  {tab === "samples"
                    ? "Sample availability is not listed."
                    : tab === "bulk"
                      ? "No verified bulk deals are listed."
                      : "No wholesale products match."}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tab === "samples" || tab === "bulk"
                    ? "Supplier sample and discount details are not connected to this demo catalog."
                    : "Try another search or clear some filters."}
                </p>
                {(filters.query || Object.keys(filters).length > 0 || tab !== "all") && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-2 text-xs font-semibold text-primary hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>

          <aside className="hidden 2xl:block">
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
              <div className="p-5">
                <h3 className="font-display text-lg font-semibold">Samples &amp; More</h3>
                <p className="mt-2 text-sm leading-5 text-muted-foreground">
                  Order product samples, explore collections, and connect directly with makers.
                </p>
                <button
                  type="button"
                  onClick={() => selectTab("samples")}
                  className="mt-4 flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold"
                >
                  Explore Samples <ArrowRight className="size-3" />
                </button>
              </div>
              <button
                type="button"
                aria-label="Explore sample availability"
                onClick={() => selectTab("samples")}
                className="block w-full"
              >
                <img
                  src={jebenaImgUrl()}
                  alt="Explore sample availability"
                  width={400}
                  height={250}
                  loading="lazy"
                  className="h-40 w-full object-cover"
                />
              </button>
            </div>
          </aside>
        </div>
      </section>

      <Dialog
        open={Boolean(actionProduct && actionKind)}
        onOpenChange={(open) => {
          if (!open) {
            setActionProduct(null);
            setActionKind(null);
            setActionError("");
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {actionKind === "quote"
                ? "Request a Quote"
                : actionKind === "bulk"
                  ? "Bulk Order Request"
                  : "Request a Sample"}
            </DialogTitle>
            <DialogDescription>
              {actionProduct?.name}. Wholesale terms and supplier contact workflows are not
              connected, so this form cannot submit yet.
            </DialogDescription>
          </DialogHeader>
          {actionProduct && (
            <form onSubmit={handleActionSubmit} className="space-y-3">
              <label className="block text-sm font-medium">
                Product
                <input
                  readOnly
                  value={actionProduct.name}
                  className="mt-1 h-10 w-full rounded-md border border-border bg-muted px-3 text-sm"
                />
              </label>
              <label className="block text-sm font-medium">
                Requested quantity
                <input
                  required
                  type="number"
                  min={actionProduct.minimumOrderQuantity ?? 1}
                  step="1"
                  name="quantity"
                  value={actionQuantity}
                  onChange={(event) => setActionQuantity(Math.max(1, Number(event.target.value)))}
                  className="mt-1 h-10 w-full rounded-md border border-border px-3 text-sm"
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  Supplier MOQ is {actionProduct.minimumOrderQuantity ?? "not listed"}.
                </span>
              </label>
              {actionKind === "bulk" && (
                <p className="rounded-md bg-muted p-3 text-sm">
                  Estimated catalog subtotal at the displayed demo price:{" "}
                  <strong>{formatPrice(actionProduct.priceUsd * actionQuantity, currency)}</strong>
                  <span>
                    {" "}
                    ({formatPrice(actionProduct.priceUsd, currency)} × {actionQuantity}).
                  </span>
                  This estimate uses the public catalog price, not a wholesale quote or checkout
                  total.
                </p>
              )}
              {actionKind !== "sample" && (
                <label className="block text-sm font-medium">
                  Target price (optional, USD per unit)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    name="targetPrice"
                    className="mt-1 h-10 w-full rounded-md border border-border px-3 text-sm"
                  />
                </label>
              )}
              <label className="block text-sm font-medium">
                Delivery destination
                <input
                  required
                  name="destination"
                  autoComplete="country-name"
                  className="mt-1 h-10 w-full rounded-md border border-border px-3 text-sm"
                />
              </label>
              <label className="block text-sm font-medium">
                Message to supplier
                <textarea
                  required
                  name="message"
                  rows={3}
                  className="mt-1 w-full rounded-md border border-border p-3 text-sm"
                />
              </label>
              {actionError && (
                <p role="alert" className="text-sm text-destructive">
                  {actionError}
                </p>
              )}
              <DialogFooter>
                <Button type="submit" variant="default">
                  {actionKind === "quote"
                    ? "Submit quote request"
                    : actionKind === "bulk"
                      ? "Continue to order"
                      : "Send sample request"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedBrand)}
        onOpenChange={(open) => !open && setSelectedBrand(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedBrand}</DialogTitle>
            <DialogDescription>
              {selectedBrandMaker?.summary ??
                "This supplier appears in ORIGIN’s illustrative product catalog. A verified brand profile has not been connected."}
            </DialogDescription>
          </DialogHeader>
          {selectedBrandMaker && (
            <p className="text-sm leading-6 text-muted-foreground">{selectedBrandMaker.story}</p>
          )}
          <section aria-labelledby="wholesale-brand-products" className="space-y-2">
            <h3 id="wholesale-brand-products" className="text-sm font-semibold">
              Catalog products
            </h3>
            {selectedBrandProducts.length ? (
              <ul className="space-y-2">
                {selectedBrandProducts.map((product) => (
                  <li key={product.id}>
                    <Link
                      to="/products/$productId"
                      params={{ productId: product.id }}
                      className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm hover:bg-accent"
                      onClick={() => setSelectedBrand(null)}
                    >
                      <span>{product.name}</span>
                      <span className="shrink-0 font-semibold">
                        {formatPrice(product.priceUsd, currency)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No catalog products are listed.</p>
            )}
          </section>
          <p className="rounded-md bg-muted p-3 text-sm">
            Wholesale pricing, minimum order quantities, certifications, and supplier availability
            are not provided for this demo profile.
          </p>
        </DialogContent>
      </Dialog>

      <Dialog open={howItWorksOpen} onOpenChange={setHowItWorksOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>How ORIGIN Wholesale Works</DialogTitle>
            <DialogDescription>
              The intended buyer journey. These steps are not yet enabled as a live trade service.
            </DialogDescription>
          </DialogHeader>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
            <li>Discover products and supplier profiles in the catalog.</li>
            <li>Request and agree on product specifications, price, quantity, and delivery.</li>
            <li>
              Place an order after supplier availability and minimum quantities are confirmed.
            </li>
            <li>Arrange payment, export shipping, and delivery through connected providers.</li>
          </ol>
          <p className="text-xs leading-5 text-muted-foreground">
            ORIGIN currently has no buyer/supplier accounts, quote storage, wholesale orders,
            payment, or export-shipping integrations.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function toggleValue<T extends string>(current: T[] | undefined, value: T): T[] | undefined {
  const next = current?.includes(value)
    ? current.filter((item) => item !== value)
    : [...(current ?? []), value];
  return next.length ? next : undefined;
}

function FilterControls({
  filters,
  onChange,
  onReset,
  resultCount,
}: {
  filters: WholesaleCatalogFilters;
  onChange: (filters: WholesaleCatalogFilters) => void;
  onReset: () => void;
  resultCount: number;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Filter catalog</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onReset}>
          Reset
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {resultCount} demo {resultCount === 1 ? "listing" : "listings"}
      </p>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Product category</legend>
        <div className="mt-2 grid gap-2">
          {categories.map((category) => (
            <label key={category.id} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={filters.categories?.includes(category.id) ?? false}
                onChange={() =>
                  onChange({
                    ...filters,
                    categories: toggleValue(filters.categories, category.id),
                  })
                }
                className="mt-0.5 size-4 accent-primary"
              />
              <span>{category.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Country of origin</legend>
        <div className="mt-2 grid gap-2">
          {originOptions.map((origin) => (
            <label key={origin} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={filters.origins?.includes(origin) ?? false}
                onChange={() =>
                  onChange({ ...filters, origins: toggleValue(filters.origins, origin) })
                }
                className="mt-0.5 size-4 accent-primary"
              />
              <span>{origin}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Origins shown are illustrative.</p>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Supplier type</legend>
        <div className="mt-2 grid gap-2">
          {supplierOptions.map((supplier) => (
            <label key={supplier.value} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={filters.supplierTypes?.includes(supplier.value) ?? false}
                onChange={() =>
                  onChange({
                    ...filters,
                    supplierTypes: toggleValue(filters.supplierTypes, supplier.value),
                  })
                }
                className="mt-0.5 size-4 accent-primary"
              />
              <span>{supplier.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Price range (catalog USD)</legend>
        <div className="mt-2 flex gap-2">
          <label className="sr-only" htmlFor="mobile-wholesale-min-price">
            Minimum price
          </label>
          <input
            id="mobile-wholesale-min-price"
            type="number"
            min="0"
            placeholder="Min"
            value={filters.minimumPrice ?? ""}
            onChange={(event) =>
              onChange({
                ...filters,
                minimumPrice: event.target.value ? Number(event.target.value) : undefined,
              })
            }
            className="h-9 min-w-0 w-1/2 rounded border border-border px-2 text-sm"
          />
          <label className="sr-only" htmlFor="mobile-wholesale-max-price">
            Maximum price
          </label>
          <input
            id="mobile-wholesale-max-price"
            type="number"
            min="0"
            placeholder="Max"
            value={filters.maximumPrice ?? ""}
            onChange={(event) =>
              onChange({
                ...filters,
                maximumPrice: event.target.value ? Number(event.target.value) : undefined,
              })
            }
            className="h-9 min-w-0 w-1/2 rounded border border-border px-2 text-sm"
          />
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Maximum MOQ</legend>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={filters.maximumMoq !== undefined}
            onChange={(event) =>
              onChange({ ...filters, maximumMoq: event.target.checked ? 100 : undefined })
            }
            className="size-4 accent-primary"
          />
          100 units or less (only when provided)
        </label>
        <p className="mt-1 text-xs text-muted-foreground">
          MOQ is not provided for the current demo listings.
        </p>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Certification labels</legend>
        <div className="mt-2 grid gap-2">
          {[...new Set(products.flatMap((product) => product.certifications))].map((cert) => (
            <label key={cert} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={filters.certifications?.includes(cert) ?? false}
                onChange={() =>
                  onChange({
                    ...filters,
                    certifications: toggleValue(filters.certifications, cert),
                  })
                }
                className="size-4 accent-primary"
              />
              {cert}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Labels are illustrative and are not independently verified.
        </p>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Availability</legend>
        <div className="mt-2 grid gap-2">
          {(["in-stock", "out-of-stock"] as const).map((availability) => (
            <label key={availability} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="mobile-wholesale-availability"
                checked={filters.availability === availability}
                onChange={() => onChange({ ...filters, availability })}
                className="size-4 accent-primary"
              />
              {availability === "in-stock" ? "In stock" : "Out of stock"}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          No supplier stock data is connected; unknown listings do not match.
        </p>
      </fieldset>

      <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        Wholesale prices, MOQ, inventory, lead times and verified documentation are not present in
        this demo catalog.
      </p>
    </div>
  );
}

function LegacyWholesale() {
  const [filters, setFilters] = useState<WholesaleCatalogFilters>({});
  const [sort, setSort] = useState<"catalog" | "name">("catalog");
  const productsForView = useMemo(
    () => filterWholesaleProducts(products, { ...filters, sort }),
    [filters, sort],
  );
  const filterCount = activeFilterCount(filters);

  function applyBuyerCategories(categoryIds: CategoryId[]) {
    setFilters({ categories: categoryIds });
    document.getElementById("wholesale-catalog")?.scrollIntoView({ behavior: "auto" });
  }

  function resetFilters() {
    setFilters({});
    setSort("catalog");
  }

  return (
    <div className="container-page max-w-none bg-white py-5 sm:py-8">
      <div className="mb-4 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary hover:underline">
          ORIGIN
        </Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">Wholesale</span>
      </div>

      <section
        aria-labelledby="wholesale-title"
        className="relative isolate grid min-h-[420px] overflow-hidden rounded-2xl bg-forest-deep text-white shadow-card lg:min-h-[470px] lg:grid-cols-[1.1fr_0.9fr]"
      >
        <img
          src={wholesaleImg.url}
          alt=""
          width={900}
          height={675}
          fetchPriority="high"
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-forest-deep/95 via-forest-deep/80 to-forest-deep/35" />
        <div className="flex flex-col items-start justify-center p-6 sm:p-10 lg:p-14">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
            Ethiopian wholesale sourcing
          </p>
          <h1
            id="wholesale-title"
            className="mt-3 max-w-3xl font-display text-4xl leading-[1.05] font-semibold sm:text-5xl lg:text-6xl"
          >
            Source Ethiopia.
            <br />
            Build your business.
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-white/85 sm:text-base sm:leading-7">
            Discover products and maker profiles from Ethiopia’s independent brands, artisans and
            producers. ORIGIN’s goal is to make multi-supplier sourcing easier for buyers around the
            world.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#wholesale-catalog"
              className={cn(buttonVariants({ variant: "gold" }), "h-11 rounded-full px-5")}
            >
              Explore products <ArrowDown aria-hidden="true" />
            </a>
            <Link
              to="/help"
              hash="contact"
              className={cn(
                buttonVariants({ variant: "outlineGold" }),
                "h-11 rounded-full border-white/40 bg-white/10 px-5 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              Contact status
            </Link>
            <Link
              to="/register/wholesale"
              className={cn(
                buttonVariants({ variant: "gold" }),
                "h-11 rounded-full border border-white/30 px-5",
              )}
            >
              Create wholesale account <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-5 max-w-xl text-xs leading-5 text-white/75">
            Public discovery only: trade pricing, wholesale accounts, RFQs, supplier verification
            and export services are not live yet.
          </p>
        </div>
        <div className="hidden items-end p-8 lg:flex">
          <div className="grid w-full grid-cols-2 gap-3">
            {[
              ["Independent", "seller identities"],
              ["Ethiopian", "origin focus"],
              ["Multi-supplier", "sourcing vision"],
              ["Export", "workflow roadmap"],
            ].map(([title, detail]) => (
              <div
                key={title}
                className="rounded-xl border border-white/20 bg-black/20 p-4 backdrop-blur-sm"
              >
                <p className="font-display text-xl font-semibold">{title}</p>
                <p className="mt-1 text-xs text-white/75">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="buyer-types-title" className="mt-12 sm:mt-16">
        <div className="mb-5 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            Sourcing for your business
          </p>
          <h2 id="buyer-types-title" className="mt-2 font-display text-3xl font-semibold">
            Wholesale solutions for every business
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Choose a buyer path to filter the current sample catalog. These are discovery shortcuts,
            not separate trade programs.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {buyerTypes.map((buyer) => (
            <button
              key={buyer.title}
              type="button"
              onClick={() => applyBuyerCategories(buyer.categories)}
              className="group min-h-40 rounded-xl border border-border bg-cream p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <buyer.icon className="size-6 text-primary" aria-hidden="true" />
              <span className="mt-4 block font-display text-xl font-semibold">{buyer.title}</span>
              <span className="mt-2 block text-sm leading-5 text-muted-foreground">
                {buyer.description}
              </span>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                Filter the catalog <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section
        id="wholesale-catalog"
        aria-labelledby="wholesale-catalog-title"
        className="mt-12 scroll-mt-24 sm:mt-16"
      >
        <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
              Product discovery
            </p>
            <h2 id="wholesale-catalog-title" className="mt-2 font-display text-3xl font-semibold">
              Discover wholesale products
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Explore current public product listings. None of these are confirmed wholesale offers;
              prices, minimums and availability require supplier records that are not connected yet.
            </p>
          </div>
          <label className="flex h-11 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-4 md:w-80">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Search products and makers</span>
            <input
              type="search"
              value={filters.query ?? ""}
              onChange={(event) =>
                setFilters((current) => ({ ...current, query: event.target.value || undefined }))
              }
              placeholder="Product, brand or origin"
              className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
            />
          </label>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{productsForView.length}</span>
            <span>{productsForView.length === 1 ? "listing" : "listings"}</span>
            {filterCount > 0 && (
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs">
                {filterCount} active {filterCount === 1 ? "filter" : "filters"}
              </span>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Sort</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as "catalog" | "name")}
              className="h-10 rounded-md border border-border bg-card px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <option value="catalog">Catalog order</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
          <div className="lg:hidden">
            <details className="group rounded-xl border border-border bg-card shadow-card">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <span>Filters {filterCount > 0 ? `(${filterCount})` : ""}</span>
                <span className="flex items-center gap-2 text-muted-foreground">
                  {productsForView.length} results
                  <ArrowDown
                    className="size-4 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <div className="border-t border-border p-3">
                <FilterControls
                  filters={filters}
                  onChange={setFilters}
                  onReset={resetFilters}
                  resultCount={productsForView.length}
                />
              </div>
            </details>
          </div>
          <aside className="hidden lg:block" aria-label="Product filters">
            <FilterControls
              filters={filters}
              onChange={setFilters}
              onReset={resetFilters}
              resultCount={productsForView.length}
            />
          </aside>
          <div>
            {productsForView.length ? (
              <ul className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {productsForView.map((product) => (
                  <li key={product.id}>
                    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card transition-shadow hover:shadow-lg">
                      <Link
                        to="/products/$productId"
                        params={{ productId: product.id }}
                        className="group block overflow-hidden bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                        aria-label={`View ${product.name}`}
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          width={900}
                          height={675}
                          loading="lazy"
                          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col p-4">
                        <p className="text-xs text-muted-foreground">
                          {product.origin} <span aria-hidden="true">·</span>{" "}
                          {categories.find((category) => category.id === product.category)?.name}
                        </p>
                        <h3 className="mt-2 font-display text-lg leading-snug font-semibold">
                          <Link
                            to="/products/$productId"
                            params={{ productId: product.id }}
                            className="hover:text-primary focus-visible:underline"
                          >
                            {product.name}
                          </Link>
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Listed by {product.merchant}
                        </p>
                        <div className="mt-4 rounded-lg bg-cream p-3">
                          <p className="text-xs font-semibold text-foreground">
                            Wholesale terms not listed
                          </p>
                          <p className="mt-1 text-xs leading-5 text-muted-foreground">
                            Trade price, MOQ, stock and lead time are not available in this demo.
                          </p>
                        </div>
                        <Link
                          to="/products/$productId"
                          params={{ productId: product.id }}
                          className={cn(
                            buttonVariants({ variant: "outlineGold" }),
                            "mt-4 h-10 w-full rounded-full",
                          )}
                        >
                          View public listing <ArrowRight aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-cream px-5 py-12 text-center">
                <h3 className="font-display text-xl font-semibold">
                  No listings match those filters
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Try another category, origin or search term.
                </p>
                <Button type="button" variant="outlineGold" className="mt-4" onClick={resetFilters}>
                  Reset filters
                </Button>
              </div>
            )}
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              All product and merchant data shown here is illustrative catalog content, not an
              active wholesale offer.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="supplier-title" className="mt-14 sm:mt-20">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
              People behind the products
            </p>
            <h2 id="supplier-title" className="mt-2 font-display text-3xl font-semibold">
              Meet the makers and brands
            </h2>
          </div>
          <Link
            to="/maker-stories"
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            All maker stories <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {makers.map((maker) => (
            <li key={maker.slug}>
              <article className="h-full overflow-hidden rounded-xl border border-border bg-card shadow-card">
                <img
                  src={maker.image}
                  alt=""
                  width={900}
                  height={675}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-5">
                  <p className="text-xs font-semibold tracking-wide text-gold uppercase">
                    Illustrative maker profile
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold">{maker.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{maker.craft}</p>
                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">
                    {maker.summary}
                  </p>
                  <Link
                    to="/maker-stories"
                    hash={maker.slug}
                    className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
                  >
                    Read maker story <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          These profiles and their details are illustrative demo content, not verified supplier
          records.
        </p>
      </section>

      <section aria-labelledby="collections-title" className="mt-14 sm:mt-20">
        <div className="mb-5 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            The ORIGIN edit
          </p>
          <h2 id="collections-title" className="mt-2 font-display text-3xl font-semibold">
            Curated Ethiopian collections
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Jump into the matching categories in the public catalog. These links do not represent
            dedicated wholesale collection pages.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {collections.map((collection) => (
            <li key={collection.title}>
              <Link
                to="/marketplace"
                search={{ cat: collection.categoryIds }}
                className="group block overflow-hidden rounded-xl border border-border bg-card shadow-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <div className="overflow-hidden">
                  <img
                    src={collection.image}
                    alt=""
                    width={900}
                    height={600}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-display text-xl font-semibold">{collection.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{collection.description}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    Browse category <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          Food and agro-processing products do not appear in the current demo catalog.
        </p>
      </section>

      <section
        aria-labelledby="consolidation-title"
        className="mt-14 rounded-2xl bg-forest-deep p-6 text-white sm:mt-20 sm:p-9 lg:p-12"
      >
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            The model ORIGIN is working toward
          </p>
          <h2
            id="consolidation-title"
            className="mt-2 font-display text-3xl font-semibold sm:text-4xl"
          >
            Many suppliers. One coordinated export.
          </h2>
          <p className="mt-3 text-sm leading-6 text-white/80 sm:text-base sm:leading-7">
            A future service could bring eligible orders from multiple Ethiopian producers together.
            This workflow is a vision only; ORIGIN does not currently collect, inspect, consolidate
            or dispatch wholesale orders.
          </p>
        </div>
        <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {exportStages.map((stage, index) => (
            <li key={stage.title} className="rounded-xl border border-white/20 bg-white/5 p-4">
              <span className="flex size-8 items-center justify-center rounded-full bg-gold text-sm font-bold text-espresso">
                {index + 1}
              </span>
              <h3 className="mt-4 font-semibold">{stage.title}</h3>
              <p className="mt-2 text-sm leading-5 text-white/75">{stage.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="documents-title" className="mt-14 sm:mt-20">
        <div className="mb-5 max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            Product & export information
          </p>
          <h2 id="documents-title" className="mt-2 font-display text-3xl font-semibold">
            Trade with greater confidence
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Before a real wholesale order, buyers need dependable product and export records. The
            current demo does not contain authoritative documents or validated certificates.
          </p>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          {documentationItems.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-border bg-card p-5 shadow-card"
            >
              <dt className="font-semibold">{item.title}</dt>
              <dd className="mt-2 text-sm leading-6 text-muted-foreground">{item.status}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          No organic, Fairtrade, ISO, EFDA, FDA or other certification is claimed by this wholesale
          page.
        </p>
      </section>

      <section aria-labelledby="buying-title" className="mt-14 sm:mt-20">
        <div className="mb-5 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            Intended buyer journey
          </p>
          <h2 id="buying-title" className="mt-2 font-display text-3xl font-semibold">
            From discovery to delivery
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            These are the planned stages of a hybrid wholesale service, not steps currently
            available for checkout.
          </p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Register", "Business buyer accounts are not enabled yet."],
            ["Discover", "Browse this illustrative product and maker catalog."],
            ["Agree terms", "Wholesale price, MOQ and quote workflows are not connected."],
            ["Order", "Wholesale cart and order creation are not available."],
            ["Fulfill", "Supplier preparation and consolidation are not operational."],
            ["Receive", "Shipment tracking is not connected."],
          ].map(([title, description], index) => (
            <li key={title} className="flex gap-4 rounded-xl border border-border bg-cream p-5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-white font-semibold text-primary">
                0{index + 1}
              </span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="wholesale-cta-title"
        className="mt-14 flex flex-col gap-5 rounded-2xl border border-border bg-cream p-6 sm:mt-20 sm:flex-row sm:items-center sm:justify-between sm:p-9"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">
            A marketplace being built from Ethiopia
          </p>
          <h2 id="wholesale-cta-title" className="mt-2 font-display text-3xl font-semibold">
            Bring Ethiopian products to your market.
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Explore the current public catalog or review the contact options available today.
            Wholesale quote submission and business registration are not available yet.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            to="/marketplace"
            className={buttonVariants({ variant: "default", className: "h-11 rounded-full px-5" })}
          >
            Browse products <ArrowRight aria-hidden="true" />
          </Link>
          <Link
            to="/help"
            hash="contact"
            className={buttonVariants({
              variant: "outlineGold",
              className: "h-11 rounded-full px-5",
            })}
          >
            View contact status
          </Link>
        </div>
      </section>
    </div>
  );
}
