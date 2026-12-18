import { describe, expect, it } from "vitest";

import { findProductByCode } from "@/data/catalog";
import { normalizeVerificationCode } from "@/lib/verification";

describe("verification code lookup", () => {
  it("trims and normalizes product codes", () => {
    expect(normalizeVerificationCode(" org-et-1001 ")).toBe("ORG-ET-1001");
    expect(findProductByCode(" org-et-1001 ")?.id).toBe("yirgacheffe-coffee");
  });

  it("rejects URLs and characters outside the product-code format", () => {
    expect(normalizeVerificationCode("https://example.com/ORG-ET-1001")).toBeUndefined();
    expect(normalizeVerificationCode("../ORG-ET-1001")).toBeUndefined();
    expect(normalizeVerificationCode("ORG ET 1001")).toBeUndefined();
  });

  it("rejects empty or overlong codes", () => {
    expect(normalizeVerificationCode("  ")).toBeUndefined();
    expect(normalizeVerificationCode("A".repeat(65))).toBeUndefined();
  });
});
