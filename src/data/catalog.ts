import basketImg from "@/assets/mesob-basket.jpg.asset.json";
import paintingImg from "@/assets/canvas-painting.jpg.asset.json";
import kemisImg from "@/assets/habesha-kemis.jpg.asset.json";
import coffeeBagImg from "@/assets/coffee-bag.jpg.asset.json";
import coffeeBeansImg from "@/assets/coffee-beans.jpg.asset.json";
import leatherImg from "@/assets/leather-bag.jpg.asset.json";
import textileImg from "@/assets/textile.jpg.asset.json";
import jebenaImg from "@/assets/jebena.jpg.asset.json";
import weaverImg from "@/assets/maker-weaver.jpg.asset.json";
import farmerImg from "@/assets/maker-coffee.jpg.asset.json";
import leatherMakerImg from "@/assets/maker-leather.jpg.asset.json";

// Demo catalogue. Merchants, ratings, certifications and shipping estimates are
// illustrative until real merchant and logistics integrations exist.

export type CategoryId = "handicrafts" | "fine-art" | "textiles" | "leather" | "coffee";
export type MerchantType = "ette" | "artisan" | "brand";
export type CollectionId = "featured" | "best" | "new" | "ette" | "inspired";
export type Origin = "Ethiopia" | "Other African";

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
  image: string;
}

export interface Product {
  id: string;
  name: string;
  merchant: string;
  merchantType: MerchantType;
  category: CategoryId;
  origin: Origin;
  certifications: string[];
  badge: string;
  priceUsd: number;
  rating: number;
  reviews: number;
  shipping: string;
  image: string;
  collections: CollectionId[];
  verifyCode: string;
  /** Higher is newer. */
  addedRank: number;
}

export interface Maker {
  slug: string;
  name: string;
  craft: string;
  location: string;
  image: string;
  summary: string;
  story: string;
  /** Search text that finds this maker's products. */
  shopQuery: string;
}

export const categories: Category[] = [
  {
    id: "handicrafts",
    name: "Handicrafts & Souvenirs",
    shortName: "Handicrafts",
    image: basketImg.url,
  },
  { id: "fine-art", name: "Fine Art & Paintings", shortName: "Fine Art", image: paintingImg.url },
  { id: "textiles", name: "Habesha Textiles", shortName: "Textiles", image: textileImg.url },
  { id: "leather", name: "Ethiopian Leather", shortName: "Leather", image: leatherImg.url },
  { id: "coffee", name: "Specialty Coffee", shortName: "Coffee", image: coffeeBeansImg.url },
];

export const merchantTypeLabels: Record<MerchantType, string> = {
  ette: "ETTE Partner",
  artisan: "Verified Artisan",
  brand: "Brand / Manufacturer",
};

export const collectionLabels: Record<CollectionId, string> = {
  featured: "Featured",
  best: "Best Sellers",
  new: "New Arrivals",
  ette: "ETTE Collection",
  inspired: "Inspired by Ethiopia",
};

export const certificationOptions = ["Organic", "Fair Trade", "Handmade"] as const;
export const originOptions: Origin[] = ["Ethiopia", "Other African"];
export const MAX_PRICE_USD = 200;

export const products: Product[] = [
  {
    id: "yirgacheffe-coffee",
    name: "Yirgacheffe Premium Coffee (250g)",
    merchant: "ETTE",
    merchantType: "ette",
    category: "coffee",
    origin: "Ethiopia",
    certifications: ["Organic"],
    badge: "Verified Seller",
    priceUsd: 24.99,
    rating: 4.8,
    reviews: 1200,
    shipping: "Est. 4–7 days worldwide",
    image: coffeeBagImg.url,
    collections: ["featured", "best", "ette"],
    verifyCode: "ORG-ET-1001",
    addedRank: 3,
  },
  {
    id: "canvas-painting",
    name: "Ethiopian Canvas Painting",
    merchant: "ETTE",
    merchantType: "ette",
    category: "fine-art",
    origin: "Ethiopia",
    certifications: ["Handmade"],
    badge: "ETTE Certified",
    priceUsd: 120,
    rating: 4.9,
    reviews: 850,
    shipping: "Est. 4–7 days worldwide",
    image: paintingImg.url,
    collections: ["featured", "ette"],
    verifyCode: "ORG-ET-1002",
    addedRank: 2,
  },
  {
    id: "habesha-kemis",
    name: "Habesha Kemis (Handwoven)",
    merchant: "Aster Design",
    merchantType: "artisan",
    category: "textiles",
    origin: "Ethiopia",
    certifications: ["Handmade"],
    badge: "Verified Artisan",
    priceUsd: 95,
    rating: 4.7,
    reviews: 642,
    shipping: "Same-day in Addis Ababa",
    image: kemisImg.url,
    collections: ["featured", "best"],
    verifyCode: "ORG-ET-1003",
    addedRank: 4,
  },
  {
    id: "mesob-basket",
    name: "Handwoven Mesob Basket",
    merchant: "Selam Crafts",
    merchantType: "artisan",
    category: "handicrafts",
    origin: "Ethiopia",
    certifications: ["Handmade", "Fair Trade"],
    badge: "Premium Quality",
    priceUsd: 85,
    rating: 4.8,
    reviews: 421,
    shipping: "Est. 4–7 days worldwide",
    image: basketImg.url,
    collections: ["featured", "new"],
    verifyCode: "ORG-ET-1004",
    addedRank: 6,
  },
  {
    id: "leather-satchel",
    name: "Full-Grain Leather Satchel",
    merchant: "Sheba Leatherworks",
    merchantType: "brand",
    category: "leather",
    origin: "Ethiopia",
    certifications: ["Handmade"],
    badge: "Verified Brand",
    priceUsd: 149,
    rating: 4.6,
    reviews: 318,
    shipping: "Est. 5–8 days worldwide",
    image: leatherImg.url,
    collections: ["featured", "best", "new", "inspired"],
    verifyCode: "ORG-ET-1005",
    addedRank: 7,
  },
  {
    id: "netela-shawl",
    name: "Tibeb Border Netela Shawl",
    merchant: "Dorze Weavers Collective",
    merchantType: "artisan",
    category: "textiles",
    origin: "Ethiopia",
    certifications: ["Handmade", "Fair Trade"],
    badge: "Verified Artisan",
    priceUsd: 48,
    rating: 4.7,
    reviews: 205,
    shipping: "Est. 4–7 days worldwide",
    image: textileImg.url,
    collections: ["featured", "new"],
    verifyCode: "ORG-ET-1006",
    addedRank: 8,
  },
  {
    id: "jebena-set",
    name: "Jebena Coffee Ceremony Set",
    merchant: "ETTE",
    merchantType: "ette",
    category: "handicrafts",
    origin: "Ethiopia",
    certifications: ["Handmade"],
    badge: "ETTE Certified",
    priceUsd: 62,
    rating: 4.9,
    reviews: 512,
    shipping: "Est. 5–8 days worldwide",
    image: jebenaImg.url,
    collections: ["featured", "best", "ette"],
    verifyCode: "ORG-ET-1007",
    addedRank: 5,
  },
  {
    id: "coffee-sampler",
    name: "East African Coffee Sampler (3 × 100g)",
    merchant: "Rift Valley Roasters",
    merchantType: "brand",
    category: "coffee",
    origin: "Other African",
    certifications: ["Organic"],
    badge: "Verified Brand",
    priceUsd: 32,
    rating: 4.5,
    reviews: 96,
    shipping: "Est. 5–8 days worldwide",
    image: coffeeBeansImg.url,
    collections: ["featured", "new", "inspired"],
    verifyCode: "ORG-AF-2001",
    addedRank: 9,
  },
];

export const makers: Maker[] = [
  {
    slug: "dorze-weavers",
    shopQuery: "Dorze",
    name: "Dorze Weavers Collective",
    craft: "Handloom cotton & tibeb borders",
    location: "Shiro Meda, Addis Ababa",
    image: weaverImg.url,
    summary:
      "Three generations at the loom, weaving netela and gabi with borders that take days to finish.",
    story:
      "The collective brings together weavers who learned the craft from their parents in the Dorze highlands. Every shawl is woven on a wooden pit loom, and each tibeb border is counted thread by thread. Selling through ORIGIN lets the weavers set their own prices and reach buyers far beyond the Shiro Meda market.",
  },
  {
    slug: "yirgacheffe-growers",
    shopQuery: "Yirgacheffe",
    name: "Yirgacheffe Growers",
    craft: "Washed specialty coffee",
    location: "Gedeo Zone, Southern Ethiopia",
    image: farmerImg.url,
    summary:
      "Smallholder farmers hand-picking ripe cherries at 1,900 metres, where coffee was first grown.",
    story:
      "Coffee here grows under shade trees on family plots of a hectare or less. Cherries are picked by hand, washed and dried on raised beds for two weeks. Each lot carries the name of the washing station it came from, so buyers know exactly where their coffee started.",
  },
  {
    slug: "sheba-leatherworks",
    shopQuery: "Sheba",
    name: "Sheba Leatherworks",
    craft: "Hand-stitched leather goods",
    location: "Merkato, Addis Ababa",
    image: leatherMakerImg.url,
    summary:
      "A small workshop turning Ethiopian highland hides into bags built to last a lifetime.",
    story:
      "Sheba started as a two-person workshop and now trains young craftspeople in cutting, stitching and finishing. The team works with full-grain Ethiopian leather and makes every bag to order, in small batches that are ready for export.",
  },
];

export function findProductByCode(code: string): Product | undefined {
  const normalized = code.trim().toUpperCase();
  return products.find((p) => p.verifyCode === normalized);
}
