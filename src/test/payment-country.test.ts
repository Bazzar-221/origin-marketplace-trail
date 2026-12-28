import { describe, expect, it } from "vitest";
import { paymentCountryCode } from "@/lib/cart-api";

describe("payment country normalization", () => {
  it.each([
    ["Ethiopia", "ET"], ["ET", "ET"], ["United States", "US"],
    ["United Kingdom", "GB"], ["Germany", "DE"], ["UAE", "AE"],
  ])("maps %s to ISO alpha-2 %s", (country, expected) => {
    expect(paymentCountryCode(country)).toBe(expected);
  });

  it("does not silently substitute a country for unknown selections", () => {
    expect(paymentCountryCode("Other")).toBe("");
    expect(paymentCountryCode("")).toBe("");
  });
});
