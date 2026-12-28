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
import berbereImg from "@/assets/berbere.jpg.asset.json";
import honeyImg from "@/assets/honey.jpg.asset.json";
import jewelryImg from "@/assets/jewelry.jpg.asset.json";
import { normalizeVerificationCode } from "@/lib/verification";

// Demo catalogue. Merchants, ratings, certifications, stock and shipping estimates are
// illustrative until real merchant and logistics integrations exist.

export type CategoryId = "handicrafts" | "fine-art" | "textiles" | "leather" | "coffee" | "food";
export type MerchantType = "ette" | "artisan" | "brand";
export type CollectionId = "featured" | "best" | "new" | "ette" | "limited" | "inspired";
export type Origin = "Ethiopia" | "Other African";

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
  image: string;
  description: string;
}

export interface Product {
  /** Also the URL slug of the product page. */
  id: string;
  name: string;
  merchant: string;
  merchantType: MerchantType;
  category: CategoryId;
  origin: Origin;
  /** Where it is made. */
  region: string;
  material: string;
  certifications: string[];
  badge: string;
  priceUsd: number;
  rating: number;
  reviews: number;
  shipping: string;
  image: string;
  /** Extra gallery photos shown after the main image. */
  gallery: string[];
  collections: CollectionId[];
  verifyCode: string;
  /** Units the merchant has ready; 0 means made to order. */
  stock: number;
  /** Numbered edition size, for limited pieces. */
  editionOf?: number;
  description: string;
  specs: [label: string, value: string][];
  /** Maker story shown on the product page. */
  makerSlug?: string;
  /** Wholesale listing for the same product, when one exists. */
  wholesaleSlug?: string;
  /** Higher is newer. */
  addedRank: number;
  /** Optional trade data. Omitted demo values must be presented as unknown, not inferred. */
  minimumOrderQuantity?: number;
  availability?: "in-stock" | "out-of-stock";
  bulkDeal?: boolean;
  sampleAvailable?: boolean;
  /** Present only when supplied by a live public API record. */
  sellerSlug?: string;
  sellerName?: string;
  brandSlug?: string;
  brandName?: string;
  verifiedSeller?: boolean;
  liveReviewCount?: number;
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
    description:
      "Baskets, coffee ceremony sets and silverwork made by hand in workshops and cooperatives across Ethiopia.",
  },
  {
    id: "fine-art",
    name: "Fine Art & Paintings",
    shortName: "Fine Art",
    image: paintingImg.url,
    description:
      "Original paintings in the Ethiopian tradition, from church-style iconography to contemporary Addis studios.",
  },
  {
    id: "textiles",
    name: "Habesha Textiles",
    shortName: "Textiles",
    image: textileImg.url,
    description:
      "Handloomed cotton dresses, netela and gabi with tibeb borders woven thread by thread.",
  },
  {
    id: "leather",
    name: "Ethiopian Leather",
    shortName: "Leather",
    image: leatherImg.url,
    description:
      "Bags and small goods cut and stitched from full-grain Ethiopian highland leather.",
  },
  {
    id: "coffee",
    name: "Specialty Coffee",
    shortName: "Coffee",
    image: coffeeBeansImg.url,
    description:
      "Single-origin coffee from the birthplace of arabica: Yirgacheffe, Sidama, Guji and beyond.",
  },
  {
    id: "food",
    name: "Spices & Pantry",
    shortName: "Spices & Pantry",
    image: berbereImg.url,
    description:
      "Berbere, highland honey and pantry staples prepared and packed by Ethiopian producers.",
  },
];

export function findCategory(slug: string): Category | undefined {
  return categories.find((c) => c.id === slug);
}

export const homeCategories: Category[] = [
  ...categories,
  {
    id: "handicrafts",
    name: "Coffee Ceremony",
    shortName: "Coffee Ceremony",
    image: jebenaImg.url,
    description: "Jebena coffee pots and the tools of the Ethiopian coffee ceremony.",
  },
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
  limited: "Limited Editions",
  inspired: "Inspired by Ethiopia",
};

export const certificationOptions = ["Organic", "Fair Trade", "Handmade"] as const;
export const MAX_PRICE_USD = 200;

const WORLDWIDE = "Est. 4–7 days worldwide";
const WORLDWIDE_SLOW = "Est. 5–8 days worldwide";

export const products: Product[] = [
  {
    id: "yirgacheffe-coffee",
    name: "Yirgacheffe Premium Coffee (250g)",
    merchant: "ETTE",
    merchantType: "ette",
    category: "coffee",
    origin: "Ethiopia",
    region: "Gedeo Zone",
    material: "Arabica coffee",
    certifications: ["Organic"],
    badge: "Verified Seller",
    priceUsd: 24.99,
    rating: 4.8,
    reviews: 1200,
    shipping: WORLDWIDE,
    image: coffeeBagImg.url,
    gallery: [coffeeBeansImg.url, farmerImg.url],
    collections: ["featured", "best", "ette"],
    verifyCode: "ORG-ET-1001",
    stock: 140,
    description:
      "Washed heirloom arabica grown above 1,900 metres in Yirgacheffe. Bright and floral, with notes of bergamot, jasmine and lemon. Roasted in small batches in Addis Ababa and packed whole-bean.",
    specs: [
      ["Net weight", "250 g"],
      ["Process", "Washed"],
      ["Altitude", "1,900–2,200 m"],
      ["Roast", "Medium"],
      ["Form", "Whole bean"],
    ],
    makerSlug: "yirgacheffe-growers",
    wholesaleSlug: "yirgacheffe-green-coffee",
    addedRank: 3,
  },
  {
    id: "canvas-painting",
    name: "Ethiopian Canvas Painting",
    merchant: "ETTE",
    merchantType: "ette",
    category: "fine-art",
    origin: "Ethiopia",
    region: "Addis Ababa",
    material: "Acrylic on canvas",
    certifications: ["Handmade"],
    badge: "ETTE Certified",
    priceUsd: 120,
    rating: 4.9,
    reviews: 850,
    shipping: WORLDWIDE,
    image: paintingImg.url,
    gallery: [],
    collections: ["featured", "ette", "limited"],
    verifyCode: "ORG-ET-1002",
    stock: 6,
    editionOf: 25,
    description:
      "An original portrait in the bold outlines and wide eyes of the Ethiopian painting tradition, painted in acrylic on stretched cotton canvas. Each piece is signed and numbered by the artist.",
    specs: [
      ["Size", "50 × 60 cm"],
      ["Medium", "Acrylic on cotton canvas"],
      ["Framing", "Stretched, unframed"],
      ["Signed", "Yes, numbered edition"],
    ],
    addedRank: 2,
  },
  {
    id: "habesha-kemis",
    name: "Habesha Kemis (Handwoven)",
    merchant: "Aster Design",
    merchantType: "artisan",
    category: "textiles",
    origin: "Ethiopia",
    region: "Addis Ababa",
    material: "Handloomed cotton",
    certifications: ["Handmade"],
    badge: "Verified Artisan",
    priceUsd: 95,
    rating: 4.7,
    reviews: 642,
    shipping: "Same-day in Addis Ababa",
    image: kemisImg.url,
    gallery: [textileImg.url, weaverImg.url],
    collections: ["featured", "best"],
    verifyCode: "ORG-ET-1003",
    stock: 0,
    description:
      "A full-length dress in soft handloomed cotton with a hand-embroidered tibeb panel at the neck, cuffs and hem. Cut and finished to order in Addis Ababa.",
    specs: [
      ["Fabric", "100% handloomed cotton"],
      ["Sizes", "S, M, L, made to measure"],
      ["Care", "Hand wash cold"],
      ["Lead time", "Made to order, 7–10 days"],
    ],
    makerSlug: "dorze-weavers",
    addedRank: 4,
  },
  {
    id: "mesob-basket",
    name: "Handwoven Mesob Basket",
    merchant: "Selam Crafts",
    merchantType: "artisan",
    category: "handicrafts",
    origin: "Ethiopia",
    region: "Harar",
    material: "Dyed grass & palm",
    certifications: ["Handmade", "Fair Trade"],
    badge: "Premium Quality",
    priceUsd: 85,
    rating: 4.8,
    reviews: 421,
    shipping: WORLDWIDE,
    image: basketImg.url,
    gallery: [],
    collections: ["featured", "new"],
    verifyCode: "ORG-ET-1004",
    stock: 18,
    description:
      "The lidded basket table at the heart of an Ethiopian meal, coiled by hand from dyed highland grass. Each one takes around three weeks and no two patterns are the same.",
    specs: [
      ["Height", "45 cm with lid"],
      ["Diameter", "38 cm"],
      ["Material", "Dyed grass and palm leaf"],
      ["Weight", "1.4 kg"],
    ],
    wholesaleSlug: "mesob-baskets",
    addedRank: 6,
  },
  {
    id: "leather-satchel",
    name: "Full-Grain Leather Satchel",
    merchant: "Sheba Leatherworks",
    merchantType: "brand",
    category: "leather",
    origin: "Ethiopia",
    region: "Addis Ababa",
    material: "Full-grain leather",
    certifications: ["Handmade"],
    badge: "Verified Brand",
    priceUsd: 149,
    rating: 4.6,
    reviews: 318,
    shipping: WORLDWIDE_SLOW,
    image: leatherImg.url,
    gallery: [leatherMakerImg.url],
    collections: ["featured", "best", "new", "inspired"],
    verifyCode: "ORG-ET-1005",
    stock: 24,
    description:
      "A structured satchel in vegetable-tanned Ethiopian highland leather with solid brass hardware. Hand-stitched in a small Merkato workshop and built to soften with age.",
    specs: [
      ["Size", "38 × 28 × 10 cm"],
      ["Leather", "Full-grain, vegetable tanned"],
      ["Hardware", "Solid brass"],
      ["Lining", "Cotton canvas"],
    ],
    makerSlug: "sheba-leatherworks",
    wholesaleSlug: "leather-satchels",
    addedRank: 7,
  },
  {
    id: "netela-shawl",
    name: "Tibeb Border Netela Shawl",
    merchant: "Dorze Weavers Collective",
    merchantType: "artisan",
    category: "textiles",
    origin: "Ethiopia",
    region: "Addis Ababa",
    material: "Handloomed cotton",
    certifications: ["Handmade", "Fair Trade"],
    badge: "Verified Artisan",
    priceUsd: 48,
    rating: 4.7,
    reviews: 205,
    shipping: WORLDWIDE,
    image: textileImg.url,
    gallery: [weaverImg.url],
    collections: ["featured", "new"],
    verifyCode: "ORG-ET-1006",
    stock: 60,
    description:
      "A light two-layer cotton shawl with a woven tibeb border in red, green and gold. Worn every day in Ethiopia and warm enough for a cool evening anywhere.",
    specs: [
      ["Size", "90 × 200 cm"],
      ["Fabric", "100% handloomed cotton"],
      ["Border", "Woven tibeb, not printed"],
      ["Care", "Hand wash cold"],
    ],
    makerSlug: "dorze-weavers",
    wholesaleSlug: "netela-shawls",
    addedRank: 8,
  },
  {
    id: "jebena-set",
    name: "Jebena Coffee Ceremony Set",
    merchant: "ETTE",
    merchantType: "ette",
    category: "handicrafts",
    origin: "Ethiopia",
    region: "Jimma",
    material: "Fired clay",
    certifications: ["Handmade"],
    badge: "ETTE Certified",
    priceUsd: 62,
    rating: 4.9,
    reviews: 512,
    shipping: WORLDWIDE_SLOW,
    image: jebenaImg.url,
    gallery: [coffeeBeansImg.url],
    collections: ["featured", "best", "ette"],
    verifyCode: "ORG-ET-1007",
    stock: 32,
    description:
      "A black clay jebena with six handleless cups and a serving tray: everything needed for a traditional coffee ceremony. Hand-thrown and pit-fired by potters in Jimma.",
    specs: [
      ["Set", "Jebena, 6 cups, tray"],
      ["Capacity", "0.8 litre"],
      ["Material", "Pit-fired clay"],
      ["Packing", "Double-boxed for export"],
    ],
    addedRank: 5,
  },
  {
    id: "coffee-sampler",
    name: "East African Coffee Sampler (3 × 100g)",
    merchant: "Rift Valley Roasters",
    merchantType: "brand",
    category: "coffee",
    origin: "Other African",
    region: "Rift Valley",
    material: "Arabica coffee",
    certifications: ["Organic"],
    badge: "Verified Brand",
    priceUsd: 32,
    rating: 4.5,
    reviews: 96,
    shipping: WORLDWIDE_SLOW,
    image: coffeeBeansImg.url,
    gallery: [],
    collections: ["featured", "new", "inspired"],
    verifyCode: "ORG-AF-2001",
    stock: 75,
    description:
      "Three 100 g bags from neighbouring origins along the Rift Valley, roasted to show how altitude and processing change the cup.",
    specs: [
      ["Net weight", "3 × 100 g"],
      ["Roast", "Light to medium"],
      ["Form", "Whole bean"],
    ],
    addedRank: 9,
  },
  {
    id: "berbere-spice",
    name: "Stone-Ground Berbere Spice (200g)",
    merchant: "Addis Spice Works",
    merchantType: "brand",
    category: "food",
    origin: "Ethiopia",
    region: "Addis Ababa",
    material: "Chilli & spice blend",
    certifications: [],
    badge: "Verified Brand",
    priceUsd: 12.5,
    rating: 4.7,
    reviews: 264,
    shipping: WORLDWIDE,
    image: berbereImg.url,
    gallery: [],
    collections: ["best", "new"],
    verifyCode: "ORG-ET-1008",
    stock: 210,
    description:
      "The deep red blend behind doro wat and misir: sun-dried chillies with korarima, fenugreek, garlic and a dozen other spices, stone-ground and packed in a resealable pouch.",
    specs: [
      ["Net weight", "200 g"],
      ["Heat", "Medium-hot"],
      ["Packaging", "Resealable pouch"],
      ["Shelf life", "18 months unopened"],
    ],
    wholesaleSlug: "berbere-spice-bulk",
    addedRank: 11,
  },
  {
    id: "highland-honey",
    name: "Tigray White Highland Honey (350g)",
    merchant: "Beza Mar Cooperative",
    merchantType: "artisan",
    category: "food",
    origin: "Ethiopia",
    region: "Tigray",
    material: "Raw honey",
    certifications: ["Organic"],
    badge: "Verified Cooperative",
    priceUsd: 18,
    rating: 4.8,
    reviews: 143,
    shipping: WORLDWIDE_SLOW,
    image: honeyImg.url,
    gallery: [],
    collections: ["new", "limited"],
    verifyCode: "ORG-ET-1009",
    stock: 40,
    description:
      "A pale, creamy honey gathered once a year from highland wildflowers by a beekeeping cooperative in Tigray. Unheated and unblended, in a 350 g glass jar.",
    specs: [
      ["Net weight", "350 g"],
      ["Type", "Raw, set honey"],
      ["Harvest", "Once a year, small batch"],
      ["Packaging", "Glass jar"],
    ],
    wholesaleSlug: "white-honey-bulk",
    addedRank: 12,
  },
  {
    id: "lalibela-cross",
    name: "Lalibela Silver Cross Pendant",
    merchant: "Selam Crafts",
    merchantType: "artisan",
    category: "handicrafts",
    origin: "Ethiopia",
    region: "Lalibela",
    material: "Silver alloy",
    certifications: ["Handmade"],
    badge: "Verified Artisan",
    priceUsd: 58,
    rating: 4.9,
    reviews: 187,
    shipping: WORLDWIDE,
    image: jewelryImg.url,
    gallery: [],
    collections: ["featured", "limited", "new"],
    verifyCode: "ORG-ET-1010",
    stock: 9,
    editionOf: 40,
    description:
      "A hand-cut openwork cross in the Lalibela pattern, made by a family of silversmiths using the lost-wax method. Supplied on a braided leather cord.",
    specs: [
      ["Pendant", "6 × 4 cm"],
      ["Metal", "Silver alloy"],
      ["Cord", "Braided leather, adjustable"],
      ["Method", "Lost-wax casting, hand finished"],
    ],
    addedRank: 10,
  },
];

export function findProduct(slug: string): Product | undefined {
  return products.find((p) => p.id === slug);
}

export const regionOptions = [...new Set(products.map((p) => p.region))].sort();
export const materialOptions = [...new Set(products.map((p) => p.material))].sort();

/** Sample reviews used on every product page until real reviews are collected. */
export const sampleReviews = [
  {
    name: "Sample review",
    place: "Berlin, Germany",
    rating: 5,
    text: "Arrived well packed and exactly as pictured. The card about the maker was a lovely touch.",
  },
  {
    name: "Sample review",
    place: "Washington DC, USA",
    rating: 5,
    text: "It feels like home. I could check the code on the label and see where it was made.",
  },
  {
    name: "Sample review",
    place: "Dubai, UAE",
    rating: 4,
    text: "Beautiful quality. Delivery took a day longer than estimated but support kept me updated.",
  },
];

export const originOptions: Origin[] = [
  ...new Set(products.map((product) => product.origin)),
].sort();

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

export function findMaker(slug: string): Maker | undefined {
  return makers.find((m) => m.slug === slug);
}

export function findProductByCode(code: string): Product | undefined {
  const normalized = normalizeVerificationCode(code);
  if (!normalized) return undefined;
  return products.find((p) => p.verifyCode === normalized);
}
