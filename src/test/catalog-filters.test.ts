import { describe, expect, it } from "vitest";
import { products } from "@/data/catalog";
import { filterProducts, parseBrowseSearch } from "@/lib/catalog-filters";
import { formatPrice } from "@/lib/currency";

describe("product filters", () => {
  it("keeps only the chosen categories", () => {
    const result = filterProducts(products, { cat: ["coffee"] });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((p) => p.category === "coffee")).toBe(true);
  });

  it("hides products above the price limit", () => {
    const result = filterProducts(products, { max: 50 });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((p) => p.priceUsd <= 50)).toBe(true);
  });

  it("filters by merchant type and origin together", () => {
    const result = filterProducts(products, { merchant: ["ette"], origin: ["Ethiopia"] });
    expect(result.map((p) => p.merchant)).toEqual(result.map(() => "ETTE"));
    expect(filterProducts(products, { merchant: ["ette"], origin: ["Other African"] })).toEqual([]);
  });

  it("shows only the ETTE Collection on that tab", () => {
    const result = filterProducts(products, { tab: "ette" });
    expect(result.every((p) => p.collections.includes("ette"))).toBe(true);
  });

  it("matches search text against product and merchant names", () => {
    expect(filterProducts(products, { q: "mesob" }).map((p) => p.id)).toEqual(["mesob-basket"]);
    expect(filterProducts(products, { q: "selam" }).map((p) => p.id)).toEqual(["mesob-basket", "lalibela-cross"]);
  });

  it("sorts by price low to high", () => {
    const prices = filterProducts(products, { sort: "price-asc" }).map((p) => p.priceUsd);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it("drops malformed URL values instead of failing", () => {
    expect(parseBrowseSearch({ cat: "coffee", max: "x", sort: "nope", q: 5 })).toEqual({});
  });
});

describe("currency display", () => {
  it("shows USD prices unchanged and converts the others", () => {
    expect(formatPrice(24.99, "USD")).toBe("$24.99");
    expect(formatPrice(100, "EUR")).toBe("€92.00");
    expect(formatPrice(100, "GBP")).toBe("£79.00");
  });
});
