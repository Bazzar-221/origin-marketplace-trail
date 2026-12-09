import type { CollectionId, Product } from "@/data/catalog";

/** Browse state kept in the URL. Every field is optional; a missing field means "no filter". */
export type BrowseSearch = {
  q?: string;
  cat?: string[];
  origin?: string[];
  merchant?: string[];
  cert?: string[];
  max?: number;
  tab?: string;
  sort?: string;
  view?: string;
};

export type SortId = "popular" | "price-asc" | "price-desc" | "rating" | "newest";
export const sortLabels: Record<SortId, string> = {
  popular: "Most Popular",
  "price-asc": "Price: Low to High",
  "price-desc": "Price: High to Low",
  rating: "Top Rated",
  newest: "Newest",
};

const collectionIds: CollectionId[] = ["featured", "best", "new", "ette", "inspired"];

function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value.filter((v): v is string => typeof v === "string" && v.length > 0);
  return list.length > 0 ? list : undefined;
}

/** Tolerant parser for validateSearch: unknown or malformed values are dropped, never thrown. */
export function parseBrowseSearch(search: Record<string, unknown>): BrowseSearch {
  const out: BrowseSearch = {};
  const q = search["q"];
  if (typeof q === "string" && q.trim()) out.q = q;
  const cat = stringList(search["cat"]);
  if (cat) out.cat = cat;
  const origin = stringList(search["origin"]);
  if (origin) out.origin = origin;
  const merchant = stringList(search["merchant"]);
  if (merchant) out.merchant = merchant;
  const cert = stringList(search["cert"]);
  if (cert) out.cert = cert;
  const max = search["max"];
  if (typeof max === "number" && Number.isFinite(max) && max >= 0) out.max = max;
  const tab = search["tab"];
  if (typeof tab === "string" && tab) out.tab = tab;
  const sort = search["sort"];
  if (typeof sort === "string" && sort in sortLabels) out.sort = sort;
  const view = search["view"];
  if (view === "list") out.view = "list";
  return out;
}

function isCollection(tab: string | undefined): tab is CollectionId {
  return collectionIds.some((id) => id === tab);
}

export function filterProducts(all: Product[], search: BrowseSearch): Product[] {
  const q = search.q?.trim().toLowerCase();
  const tab = search.tab;
  const max = search.max;
  const result = all.filter((p) => {
    if (isCollection(tab) && !p.collections.includes(tab)) return false;
    if (search.cat && !search.cat.includes(p.category)) return false;
    if (search.origin && !search.origin.includes(p.origin)) return false;
    if (search.merchant && !search.merchant.includes(p.merchantType)) return false;
    if (search.cert && !search.cert.some((c) => p.certifications.includes(c))) return false;
    if (max !== undefined && p.priceUsd > max) return false;
    if (q) {
      const haystack = `${p.name} ${p.merchant} ${p.category} ${p.badge}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...result];
  switch (search.sort) {
    case "price-asc":
      sorted.sort((a, b) => a.priceUsd - b.priceUsd);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.priceUsd - a.priceUsd);
      break;
    case "rating":
      sorted.sort((a, b) => b.rating - a.rating);
      break;
    case "newest":
      sorted.sort((a, b) => b.addedRank - a.addedRank);
      break;
    default:
      sorted.sort((a, b) => b.reviews - a.reviews);
  }
  return sorted;
}
