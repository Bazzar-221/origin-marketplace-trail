import type { CategoryId, MerchantType, Origin, Product } from "@/data/catalog";

export interface WholesaleCatalogFilters {
  query?: string | undefined;
  categories?: CategoryId[] | undefined;
  origins?: Origin[] | undefined;
  supplierTypes?: MerchantType[] | undefined;
  certifications?: string[] | undefined;
  minimumPrice?: number | undefined;
  maximumPrice?: number | undefined;
  maximumMoq?: number | undefined;
  availability?: "in-stock" | "out-of-stock" | undefined;
  bulkDealsOnly?: boolean | undefined;
  samplesOnly?: boolean | undefined;
  sort?: "catalog" | "name" | undefined;
}

export function filterWholesaleProducts(
  all: Product[],
  filters: WholesaleCatalogFilters,
): Product[] {
  const query = filters.query?.trim().toLowerCase();
  const filtered = all.filter((product) => {
    if (filters.categories?.length && !filters.categories.includes(product.category)) return false;
    if (filters.origins?.length && !filters.origins.includes(product.origin)) return false;
    if (filters.supplierTypes?.length && !filters.supplierTypes.includes(product.merchantType)) {
      return false;
    }
    if (
      filters.certifications?.length &&
      !filters.certifications.some((certification) =>
        product.certifications.includes(certification),
      )
    ) {
      return false;
    }
    if (filters.minimumPrice !== undefined && product.priceUsd < filters.minimumPrice) return false;
    if (filters.maximumPrice !== undefined && product.priceUsd > filters.maximumPrice) return false;
    if (filters.maximumMoq !== undefined) {
      if (
        product.minimumOrderQuantity === undefined ||
        product.minimumOrderQuantity > filters.maximumMoq
      ) {
        return false;
      }
    }
    if (filters.availability && product.availability !== filters.availability) return false;
    if (filters.bulkDealsOnly && product.bulkDeal !== true) return false;
    if (filters.samplesOnly && product.sampleAvailable !== true) return false;

    if (query) {
      const searchable = `${product.name} ${product.merchant} ${product.origin} ${product.category}`;
      if (!searchable.toLowerCase().includes(query)) return false;
    }

    return true;
  });

  if (filters.sort === "name") {
    filtered.sort((left, right) => left.name.localeCompare(right.name));
  }

  return filtered;
}
