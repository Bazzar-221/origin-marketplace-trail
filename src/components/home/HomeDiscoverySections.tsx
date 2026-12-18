import { useState } from "react";

import coffeeBagImg from "@/assets/coffee-bag.jpg.asset.json";
import habeshaKemisImg from "@/assets/habesha-kemis.jpg.asset.json";
import jebenaImg from "@/assets/jebena.jpg.asset.json";
import leatherBagImg from "@/assets/leather-bag.jpg.asset.json";
import mesobBasketImg from "@/assets/mesob-basket.jpg.asset.json";
import textileImg from "@/assets/textile.jpg.asset.json";
import {
  ProductShelf,
  type ProductShelfCard,
  type ProductShelfTab,
} from "@/components/home/ProductShelf";
import { products, type CategoryId, type CollectionId } from "@/data/catalog";
import type { ProductCollectionCard } from "@/components/shop/ProductCard";

const giftCategories: CategoryId[] = ["handicrafts", "textiles", "leather", "coffee", "fine-art"];

const giftCollections: ProductCollectionCard[] = [
  {
    id: "gifts-for-her",
    title: "Gifts for Her",
    image: habeshaKemisImg.url,
    categoryIds: ["textiles", "handicrafts"],
  },
  {
    id: "gifts-for-him",
    title: "Gifts for Him",
    image: leatherBagImg.url,
    categoryIds: ["leather", "handicrafts"],
  },
  {
    id: "corporate-gifts",
    title: "Corporate Gifts",
    image: coffeeBagImg.url,
    categoryIds: ["coffee", "handicrafts"],
  },
  {
    id: "ethiopian-heritage",
    title: "Ethiopian Heritage Collection",
    image: jebenaImg.url,
    categoryIds: ["handicrafts", "fine-art", "textiles"],
  },
  {
    id: "holiday-seasonal-picks",
    title: "Holiday & Seasonal Picks",
    image: textileImg.url,
    categoryIds: ["textiles", "coffee", "handicrafts"],
  },
  {
    id: "handmade-gift-sets",
    title: "Handmade Gift Sets",
    image: mesobBasketImg.url,
    categoryIds: ["handicrafts"],
  },
];

const dealsTabs: ProductShelfTab[] = [
  { id: "featured", label: "Featured" },
  { id: "deals", label: "Today's Deals" },
  { id: "best", label: "Best Sellers" },
  { id: "new", label: "New Arrivals" },
  { id: "trending", label: "Trending" },
];

type DealsTab = "featured" | "deals" | "best" | "new" | "trending";

const productExamples = new Set([
  "yirgacheffe-coffee",
  "mesob-basket",
  "habesha-kemis",
  "jebena-set",
  "leather-satchel",
  "canvas-painting",
]);

const collectionForTab: Partial<Record<DealsTab, CollectionId>> = {
  featured: "featured",
  best: "best",
  new: "new",
};

const emptyMessages: Record<DealsTab, string> = {
  featured: "There are no featured sample products in this collection yet.",
  deals: "No verified discounts are available yet, so there are no Today's Deals to show.",
  best: "There are no products in this sample best-seller collection yet.",
  new: "There are no new-arrival sample products in this collection yet.",
  trending: "Trending products will appear when live popularity data is available.",
};

function isDealsTab(tabId: string): tabId is DealsTab {
  return dealsTabs.some((tab) => tab.id === tabId);
}

export function HomeDiscoverySections() {
  const [activeTab, setActiveTab] = useState<DealsTab>("featured");
  const collectionId = collectionForTab[activeTab];
  const productsForTab = collectionId
    ? products.filter(
        (product) => productExamples.has(product.id) && product.collections.includes(collectionId),
      )
    : [];
  const productCards: ProductShelfCard[] = productsForTab.map((product) => ({
    key: product.id,
    kind: "product",
    product,
  }));
  const collectionCards: ProductShelfCard[] = giftCollections.map((collection) => ({
    key: collection.id,
    kind: "collection",
    collection,
  }));

  return (
    <div className="flex flex-col gap-6">
      <ProductShelf
        sectionId="gifts-special-collections"
        eyebrow="Thoughtful Gifting"
        title="Gifts & Special Collections"
        description="Discover meaningful gifts inspired by Ethiopian creativity, culture, and craftsmanship."
        viewAllLabel="View All Gifts"
        viewAllSearch={{ cat: giftCategories }}
        cards={collectionCards}
        cardListLabel="Gift and special collections"
        horizontalCards
        fullBleedCollectionCards
      />
      <div>
        <ProductShelf
          sectionId="today-deals-bestsellers"
          eyebrow="Special Offers"
          title="Today's Deals & Best Sellers"
          description="Explore popular Ethiopian handmade products, exciting offers, and new discoveries."
          viewAllLabel="View All Products"
          cards={productCards}
          cardListLabel={`${dealsTabs.find((tab) => tab.id === activeTab)?.label ?? "Featured"} products`}
          tabs={dealsTabs}
          tabsLabel="Product offers and collections"
          activeTab={activeTab}
          onTabChange={(tabId) => {
            if (isDealsTab(tabId)) setActiveTab(tabId);
          }}
          emptyMessage={emptyMessages[activeTab]}
        />
        <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
          Product prices and collection groupings are illustrative catalog data. Discounts, verified
          ratings, live sales rankings and stock information are not connected.
        </p>
      </div>
    </div>
  );
}
