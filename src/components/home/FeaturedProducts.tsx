import { ProductShelf } from "@/components/home/ProductShelf";
import { products, collectionLabels, type CollectionId } from "@/data/catalog";
import { filterProducts, type BrowseSearch } from "@/lib/catalog-filters";

const collections: CollectionId[] = ["featured", "new", "ette"];

export function FeaturedProducts({
  search,
  onCollectionChange,
}: {
  search: BrowseSearch;
  onCollectionChange: (tab: CollectionId) => void;
}) {
  const activeCollection = collections.includes(search.tab as CollectionId)
    ? (search.tab as CollectionId)
    : "featured";
  const visibleProducts = filterProducts(products, {
    ...search,
    tab: activeCollection,
    sort: search.sort ?? "popular",
  });

  return (
    <ProductShelf
      sectionId="products"
      title="A Few Finds to Discover"
      viewAllLabel="View All Products"
      viewAllSearch={search}
      cardListLabel={`${collectionLabels[activeCollection]} products`}
      cards={visibleProducts
        .slice(0, 5)
        .map((product) => ({ key: product.id, kind: "product" as const, product }))}
      tabs={collections.map((collection) => ({
        id: collection,
        label: collectionLabels[collection],
      }))}
      tabsLabel="Product collections"
      activeTab={activeCollection}
      onTabChange={(tabId) => {
        const collection = collections.find((candidate) => candidate === tabId);
        if (collection) onCollectionChange(collection);
      }}
      emptyMessage="No products match these filters. Browse the marketplace for all products."
    />
  );
}
