import { describe, expect, it } from "vitest";

import { products } from "@/data/catalog";
import { filterWholesaleProducts } from "@/lib/wholesale-catalog";

describe("wholesale catalog discovery", () => {
  it("combines category, origin, supplier type, and text filters", () => {
    const result = filterWholesaleProducts(products, {
      categories: ["coffee"],
      origins: ["Ethiopia"],
      supplierTypes: ["ette"],
      query: "yirgacheffe",
    });

    expect(result.map((product) => product.id)).toEqual(["yirgacheffe-coffee"]);
  });

  it("returns no products when filters do not match the catalog", () => {
    expect(
      filterWholesaleProducts(products, {
        categories: ["fine-art"],
        origins: ["Other African"],
      }),
    ).toEqual([]);
  });

  it("sorts by product name without relying on illustrative popularity or trade data", () => {
    const result = filterWholesaleProducts(products, { sort: "name" });
    expect(result.map((product) => product.name)).toEqual(
      result
        .map((product) => product.name)
        .slice()
        .sort((left, right) => left.localeCompare(right)),
    );
  });
});
