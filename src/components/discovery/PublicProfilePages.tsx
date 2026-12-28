import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Heart, MapPin, Package, Search, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import {
  fetchArtisanProfile,
  fetchBrand,
  fetchBrandProducts,
  fetchSellerStoreProducts,
  fetchSellerStorefront,
  followSeller,
  unfollowSeller,
  type PublicBrand,
  type PublicListing,
  type PublicProductPage,
  type SellerStorefront,
} from "@/lib/public-profiles-api";

export function ListingCard({ product, layout = "grid" }: { product: PublicListing; layout?: "grid" | "list" }) {
  const image = product.images.find((item) => item.isPrimary)?.url ?? product.images[0]?.url;
  const price = product.retailPriceMinorUnits ?? product.wholesalePriceMinorUnits;
  return (
    <article className={`group flex overflow-hidden rounded-xl border border-stone-200 bg-white shadow-card ${layout === "list" ? "flex-row" : "flex-col"}`}>
      <Link
        to="/products/$productId"
        params={{ productId: product.id }}
        className={`block shrink-0 overflow-hidden bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89552] ${layout === "list" ? "w-32 sm:w-48" : "aspect-[4/3] w-full"}`}
      >
        {image ? (
          <img src={image} alt={product.name} loading="lazy" className={`object-cover ${layout === "list" ? "size-full min-h-32" : "size-full"}`} />
        ) : (
          <span className="grid size-full place-items-center text-stone-400">
            <Package aria-hidden="true" />
          </span>
        )}
      </Link>
      <div className="min-w-0 flex-1 space-y-2 p-3">
        {product.brand?.slug && (
          <Link
            to="/brands/$slug"
            params={{ slug: product.brand.slug }}
            search={{ brand: undefined }}
            className="text-xs font-semibold text-[#80632D] hover:underline"
          >
            {product.brand.name}
          </Link>
        )}
        <h2 className="line-clamp-2 min-h-10 text-sm font-semibold text-[#252525]">
          <Link
            to="/products/$productId"
            params={{ productId: product.id }}
            className="hover:underline"
          >
            {product.name}
          </Link>
        </h2>
        <p className="truncate text-xs text-stone-600">
          Sold by: {product.seller.slug ? (
            <Link to="/sellers/$slug" params={{ slug: product.seller.slug }} className="font-medium hover:underline">
              {product.seller.displayName || product.seller.businessName}
            </Link>
          ) : <span>{product.seller.displayName || product.seller.businessName}</span>}
          {product.seller.verificationStatus === "APPROVED" && <BadgeCheck className="ml-1 inline size-3.5 text-emerald-700" aria-label="Verified seller" />}
        </p>
        <p className="flex items-center gap-1 text-xs text-stone-600">
          <Star className="size-3.5 fill-[#B89552] text-[#B89552]" aria-hidden="true" />
          {product.rating?.averageRating == null
            ? "No reviews yet"
            : `${product.rating.averageRating.toFixed(1)} (${product.rating.count})`}
        </p>
        <p className="font-semibold text-[#252525]">
          {new Intl.NumberFormat(undefined, {
            style: "currency",
            currency: product.priceCurrency,
          }).format(Number(price) / 100)}
        </p>
      </div>
    </article>
  );
}

function ProductGrid({ page, loading }: { page: PublicProductPage | null; loading: boolean }) {
  if (loading)
    return (
      <div
        role="status"
        className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500"
      >
        Loading products…
      </div>
    );
  if (!page?.items.length)
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-600">
        No approved products match these filters.
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {page.items.map((product) => (
        <ListingCard key={product.id} product={product} />
      ))}
    </div>
  );
}

function ProfileFilters({
  search,
  setSearch,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  minRating,
  setMinRating,
  sort,
  setSort,
  categoryId,
  setCategoryId,
  categories,
}: {
  search: string;
  setSearch: (value: string) => void;
  minPrice: string;
  setMinPrice: (value: string) => void;
  maxPrice: string;
  setMaxPrice: (value: string) => void;
  minRating: string;
  setMinRating: (value: string) => void;
  sort: string;
  setSort: (value: string) => void;
  categoryId: string;
  setCategoryId: (value: string) => void;
  categories: Array<{ id: string; name: string }>;
}) {
  return (
    <div className="mb-4 grid gap-2 rounded-xl border border-stone-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-6">
      <label className="relative sm:col-span-2 lg:col-span-1">
        <span className="sr-only">Search products</span>
        <Search className="absolute left-3 top-2.5 size-4 text-stone-400" />
        <Input
          className="pl-9"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search products"
        />
      </label>
      <label className="text-xs text-stone-600">
        Minimum price
        <Input
          aria-label="Minimum price"
          type="number"
          min="0"
          value={minPrice}
          onChange={(event) => setMinPrice(event.target.value)}
        />
      </label>
      <label className="text-xs text-stone-600">
        Maximum price
        <Input
          aria-label="Maximum price"
          type="number"
          min="0"
          value={maxPrice}
          onChange={(event) => setMaxPrice(event.target.value)}
        />
      </label>
      <label className="text-xs text-stone-600">
        Category
        <select
          aria-label="Product category"
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-stone-600">
        Minimum product rating
        <select
          aria-label="Minimum product rating"
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={minRating}
          onChange={(event) => setMinRating(event.target.value)}
        >
          <option value="">Any rating</option>
          {[5, 4, 3, 2, 1].map((rating) => (
            <option key={rating} value={rating}>
              {rating}+ stars
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-stone-600">
        Sort
        <select
          aria-label="Sort products"
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={sort}
          onChange={(event) => setSort(event.target.value)}
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
      </label>
    </div>
  );
}

function useProductFilters(
  load: (values: {
    page: number;
    limit: number;
    q?: string;
    categoryId?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    sort: string;
  }) => Promise<PublicProductPage>,
) {
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [minRating, setMinRating] = useState("");
  const [sort, setSort] = useState("newest");
  const [pageNumber, setPageNumber] = useState(1);
  const [page, setPage] = useState<PublicProductPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    const handle = window.setTimeout(() => {
      load({
        page: pageNumber,
        limit: 20,
        ...(search.trim() ? { q: search.trim() } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(minPrice ? { minPrice: Number(minPrice) } : {}),
        ...(maxPrice ? { maxPrice: Number(maxPrice) } : {}),
        ...(minRating ? { minRating: Number(minRating) } : {}),
        sort,
      })
        .then((result) => {
          if (current) {
            setPage(result);
            setLoading(false);
          }
        })
        .catch((reason: unknown) => {
          if (current) {
            setError((reason as Error).message || "Could not load products.");
            setLoading(false);
          }
        });
    }, 180);
    return () => {
      current = false;
      window.clearTimeout(handle);
    };
  }, [load, pageNumber, search, categoryId, minPrice, maxPrice, minRating, sort]);
  return {
    search,
    setSearch: (value: string) => {
      setSearch(value);
      setPageNumber(1);
    },
    minPrice,
    setMinPrice,
    maxPrice,
    setMaxPrice,
    minRating,
    setMinRating,
    sort,
    setSort,
    categoryId,
    setCategoryId: (value: string) => {
      setCategoryId(value);
      setPageNumber(1);
    },
    page,
    loading,
    error,
    pageNumber,
    setPageNumber,
  };
}

export function SellerStorefrontPage({ slug }: { slug: string }) {
  const [seller, setSeller] = useState<SellerStorefront | null>(null);
  const [error, setError] = useState("");
  const [followingBusy, setFollowingBusy] = useState(false);
  useEffect(() => {
    let current = true;
    fetchSellerStorefront(slug)
      .then((data) => {
        if (current) setSeller(data);
      })
      .catch((reason: unknown) => {
        if (current) setError((reason as Error).message || "Could not load storefront.");
      });
    return () => {
      current = false;
    };
  }, [slug]);
  const load = useMemo(
    () => (values: Parameters<typeof fetchSellerStoreProducts>[1]) =>
      fetchSellerStoreProducts(slug, values),
    [slug],
  );
  const filters = useProductFilters(load);
  const toggleFollow = async () => {
    if (!seller) return;
    if (!sessionStorage.getItem("access_token")) {
      window.location.assign("/account");
      return;
    }
    setFollowingBusy(true);
    try {
      const result = seller.isFollowing
        ? await unfollowSeller(seller.id)
        : await followSeller(seller.id);
      setSeller({ ...seller, isFollowing: result.following, followerCount: result.followerCount });
    } catch (reason) {
      setError((reason as Error).message || "Could not update follow status.");
    } finally {
      setFollowingBusy(false);
    }
  };
  if (error && !seller) return <ProfileError error={error} />;
  if (!seller) return <ProfileLoading />;
  return (
    <main className="container-page max-w-7xl py-6 sm:py-9">
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="h-36 bg-[#EEE9DF] sm:h-52">
          {seller.bannerUrl && (
            <img src={seller.bannerUrl} alt="" className="size-full object-cover" />
          )}
        </div>
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:p-6">
          <div className="-mt-14 grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-white bg-stone-100 text-2xl font-semibold sm:size-28">
            {seller.logoUrl ? (
              <img
                src={seller.logoUrl}
                alt={`${seller.businessName} logo`}
                className="size-full object-cover"
              />
            ) : (
              seller.businessName.slice(0, 1)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-[#252525] sm:text-3xl">
                {seller.displayName || seller.businessName}
              </h1>
              {seller.verifiedSeller && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                  <BadgeCheck className="size-4" />
                  Verified Seller
                </span>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1 text-sm text-stone-600">
              <MapPin className="size-4" />
              {[seller.city, seller.region, seller.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <Button
            variant="outlineGold"
            onClick={() => void toggleFollow()}
            disabled={followingBusy}
            aria-pressed={seller.isFollowing}
          >
            <Heart className={`mr-2 size-4 ${seller.isFollowing ? "fill-current" : ""}`} />
            {seller.isFollowing ? "Following" : "Follow Shop"} · {seller.followerCount}
          </Button>
          <Button
            variant="gold"
            onClick={() => {
              if (!sessionStorage.getItem("access_token")) window.location.assign("/account");
              else document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            Contact Seller
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-stone-200 bg-stone-200 sm:grid-cols-3">
          <Stat label="Active products" value={seller.activeProductCount} />
          <Stat label="Member since" value={new Date(seller.createdAt).getFullYear()} />
          <Stat label="Product reviews" value={seller.productReviewSummary.count} />
        </div>
        <nav
          aria-label="Seller storefront sections"
          className="flex gap-1 overflow-x-auto border-t border-stone-200 p-2"
        >
          {[
            ["shop-home", "Shop Home"],
            ["all-products", "All Products"],
            ["categories", "Categories"],
            ["about", "About the Seller"],
            ["reviews", "Reviews"],
            ["contact", "Contact"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
      <section id="shop-home" className="scroll-mt-20 py-7">
        <div className="mb-4">
          <h2 className="text-xl font-semibold">Shop Home</h2>
          <p className="mt-1 text-sm text-stone-600">
            {seller.description || "This seller has not added a public description yet."}
          </p>
        </div>
        <div id="all-products" className="scroll-mt-20">
          <h2 className="mb-3 text-xl font-semibold">All Products</h2>
          <ProfileFilters {...filters} categories={uniqueCategories(filters.page)} />
          <ProductResults filters={filters} />
        </div>
      </section>
      <section id="categories" className="scroll-mt-20 border-t border-stone-200 py-7">
        <h2 className="text-xl font-semibold">Categories</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {uniqueCategories(filters.page).map((category) => (
            <button
              key={category.id}
              onClick={() => filters.setCategoryId(category.id)}
              className="rounded-full border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50"
            >
              {category.name}
            </button>
          ))}
          {!uniqueCategories(filters.page).length && (
            <p className="text-sm text-stone-600">No product categories are available yet.</p>
          )}
        </div>
      </section>
      <section id="about" className="scroll-mt-20 border-t border-stone-200 py-7">
        <h2 className="text-xl font-semibold">About the Seller</h2>
        {seller.storyTitle && <h3 className="mt-3 font-semibold">{seller.storyTitle}</h3>}
        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-stone-700">
          {seller.storyBody ||
            seller.description ||
            "The seller has not added a public business story yet."}
        </p>
        {seller.craftingTechniques && (
          <p className="mt-3 text-sm">
            <strong>Craftsmanship:</strong> {seller.craftingTechniques}
          </p>
        )}
        {seller.materialsUsed && (
          <p className="mt-2 text-sm">
            <strong>Materials:</strong> {seller.materialsUsed}
          </p>
        )}
        <p className="mt-3 text-xs text-stone-500">
          Registration details and private verification records are not shown publicly.
        </p>
      </section>
      <section id="reviews" className="scroll-mt-20 border-t border-stone-200 py-7">
        <h2 className="text-xl font-semibold">Seller Reviews</h2>
        <p className="mt-1 text-sm text-stone-600">
          Seller reviews are separate from product reviews.
        </p>
        <div className="mt-3 rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-600">
          No seller reviews yet.
        </div>
        {seller.productReviewSummary.count > 0 && (
          <p className="mt-2 text-xs text-stone-500">
            Products have {seller.productReviewSummary.count} reviews
            {seller.productReviewSummary.averageRating != null
              ? ` averaging ${seller.productReviewSummary.averageRating.toFixed(1)} stars`
              : ""}
            .
          </p>
        )}
      </section>
      <section id="contact" className="scroll-mt-20 border-t border-stone-200 py-7">
        <h2 className="text-xl font-semibold">Contact</h2>
        <p className="mt-2 text-sm text-stone-600">
          Seller messaging is not connected in this project yet. Public phone and email details are
          not exposed.
        </p>
      </section>
      {filters.error && (
        <p role="alert" className="text-sm text-red-700">
          {filters.error}
        </p>
      )}
    </main>
  );
}

export function BrandStorePage({ slug }: { slug: string }) {
  const [brand, setBrand] = useState<PublicBrand | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    fetchBrand(slug)
      .then((data) => {
        if (current) setBrand(data);
      })
      .catch((reason: unknown) => {
        if (current) setError((reason as Error).message || "Could not load brand.");
      });
    return () => {
      current = false;
    };
  }, [slug]);
  const load = useMemo(
    () => (values: Parameters<typeof fetchBrandProducts>[1]) => fetchBrandProducts(slug, values),
    [slug],
  );
  const filters = useProductFilters(load);
  if (error) return <ProfileError error={error} />;
  if (!brand) return <ProfileLoading />;
  return (
    <main className="container-page max-w-7xl py-6 sm:py-9">
      <header className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {brand.logoUrl && (
            <img
              src={brand.logoUrl}
              alt={`${brand.name} logo`}
              className="size-24 rounded-xl border border-stone-200 object-cover"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-semibold">{brand.name}</h1>
              {brand.verified && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                  Verified Brand
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-stone-600">
              {brand.description || "This brand has not added a public description yet."}
            </p>
            {brand.country && (
              <p className="mt-2 flex items-center gap-1 text-sm text-stone-600">
                <MapPin className="size-4" />
                {brand.country}
              </p>
            )}
          </div>
        </div>
        <p className="mt-4 text-xs text-stone-500">
          Brand verification and ownership are not recorded in the current database.
        </p>
      </header>
      <nav aria-label="Brand sections" className="my-4 flex gap-2 overflow-x-auto">
        {[
          ["Brand Home", "#brand-home"],
          ["All Products", "#brand-products"],
          ["Categories", "#brand-categories"],
          ["Collections", "#brand-collections"],
          ["About the Brand", "#brand-about"],
        ].map(([label, href]) => (
            <a
              key={label}
              href={href}
              className="whitespace-nowrap rounded-full border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              {label}
            </a>
          ),
        )}
      </nav>
      <section id="brand-home">
        <div id="brand-products" className="scroll-mt-20" />
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-xl font-semibold">All Products</h2>
          <span className="text-sm text-stone-500">{brand.activeProductCount} active listings</span>
        </div>
        <ProfileFilters {...filters} categories={uniqueCategories(filters.page)} />
        <ProductResults filters={filters} />
      </section>
      <section id="brand-categories" className="mt-7 border-t border-stone-200 py-6">
        <h2 className="text-xl font-semibold">Categories</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {uniqueCategories(filters.page).map((category) => (
            <button key={category.id} onClick={() => filters.setCategoryId(category.id)} className="rounded-full border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50">
              {category.name}
            </button>
          ))}
          {!uniqueCategories(filters.page).length && <p className="text-sm text-stone-600">No product categories are available yet.</p>}
        </div>
      </section>
      <section id="brand-collections" className="mt-7 border-t border-stone-200 py-6">
        <h2 className="text-xl font-semibold">Collections</h2>
        <p className="mt-2 text-sm text-stone-600">This brand does not have public collections configured.</p>
      </section>
      <section id="brand-about" className="mt-7 border-t border-stone-200 py-6">
        <h2 className="text-xl font-semibold">About the Brand</h2>
        <p className="mt-2 text-sm leading-6 text-stone-700">
          {brand.description || "No brand story has been added."}
        </p>
        <p className="mt-2 text-xs text-stone-500">
          A separate brand story and official owner relationship are not available in the current
          brand record.
        </p>
      </section>
      {filters.error && (
        <p role="alert" className="text-sm text-red-700">
          {filters.error}
        </p>
      )}
    </main>
  );
}

export function ArtisanProfilePage({ slug }: { slug: string }) {
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    fetchArtisanProfile(slug).catch((reason: unknown) => {
      if (current)
        setError(
          reason instanceof ApiError && reason.status === 404
            ? "This maker does not have a public profile yet."
            : (reason as Error).message || "Could not load maker profile.",
        );
    });
    return () => {
      current = false;
    };
  }, [slug]);
  return (
    <main className="container-page max-w-3xl py-12">
      <section className="rounded-2xl border border-stone-200 bg-white p-7 text-center">
        <h1 className="text-2xl font-semibold">Maker profile</h1>
        <p className="mt-2 text-sm text-stone-600">{error || "Loading maker profile…"}</p>
        <Link
          to="/artisans"
          className="mt-5 inline-flex text-sm font-semibold text-[#80632D] hover:underline"
        >
          Explore artisans
        </Link>
      </section>
    </main>
  );
}

function ProductResults({ filters }: { filters: ReturnType<typeof useProductFilters> }) {
  return (
    <>
      <ProductGrid page={filters.page} loading={filters.loading} />
      {filters.page && filters.page.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-stone-500">
            Page {filters.pageNumber} of {filters.page.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={filters.pageNumber <= 1}
              onClick={() => filters.setPageNumber(filters.pageNumber - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={filters.pageNumber >= filters.page.totalPages}
              onClick={() => filters.setPageNumber(filters.pageNumber + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
function uniqueCategories(page: PublicProductPage | null): Array<{ id: string; name: string }> {
  return [
    ...new Map(
      (page?.items ?? [])
        .filter((item) => item.category)
        .map((item) => [item.category!.id, { id: item.category!.id, name: item.category!.name }]),
    ).values(),
  ];
}
function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white p-3 text-center">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-stone-500">{label}</p>
    </div>
  );
}
function ProfileLoading() {
  return (
    <main className="container-page max-w-7xl py-12">
      <div
        role="status"
        className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500"
      >
        Loading profile…
      </div>
    </main>
  );
}
function ProfileError({ error }: { error: string }) {
  return (
    <main className="container-page max-w-3xl py-12">
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
      >
        {error}
      </div>
    </main>
  );
}
