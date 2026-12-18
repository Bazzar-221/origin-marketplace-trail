import { categories, makers, products, type Maker, type Product } from "@/data/catalog";

export interface CatalogBrand {
  slug: string;
  name: string;
  maker?: Maker;
  products: Product[];
  coverImage: string;
  origins: string[];
  categoryIds: Product["category"][];
  latestProduct: Product;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getCatalogBrands(): CatalogBrand[] {
  const names = [
    ...new Set(
      products
        .filter((product) => product.merchantType === "brand" || product.merchantType === "artisan")
        .map((product) => product.merchant),
    ),
  ];

  return names
    .map((name) => {
      const brandProducts = products.filter((product) => product.merchant === name);
      const maker = makers.find((item) => item.name.toLowerCase() === name.toLowerCase());
      const latestProduct = [...brandProducts].sort((a, b) => b.addedRank - a.addedRank)[0];
      if (!latestProduct) return null;

      return {
        slug: slugify(name),
        name,
        maker,
        products: brandProducts,
        coverImage: maker?.image ?? latestProduct.image,
        origins: [...new Set(brandProducts.map((product) => product.origin))],
        categoryIds: [...new Set(brandProducts.map((product) => product.category))],
        latestProduct,
      };
    })
    .filter((brand): brand is CatalogBrand => brand !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getMakerProducts(maker: Maker): Product[] {
  const needle = maker.shopQuery.toLowerCase();
  return products.filter(
    (product) =>
      product.merchant.toLowerCase() === maker.name.toLowerCase() ||
      product.name.toLowerCase().includes(needle),
  );
}

export function categoryName(categoryId: Product["category"]) {
  return categories.find((category) => category.id === categoryId)?.name ?? categoryId;
}
