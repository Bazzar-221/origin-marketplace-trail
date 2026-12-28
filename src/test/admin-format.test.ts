import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatRelative } from "@/components/admin/format";

describe("admin date formatters", () => {
  it("formats API date strings, Date instances, and numeric timestamps", () => {
    expect(formatDate("2026-12-23T00:00:00.000Z")).not.toBe("—");
    expect(formatDate(new Date("2026-12-23T00:00:00.000Z"))).not.toBe("—");
    expect(formatDate(Date.parse("2026-12-23T00:00:00.000Z"))).not.toBe("—");
    expect(formatDateTime(Date.parse("2026-12-23T00:00:00.000Z"))).not.toBe("—");
    expect(formatRelative(Date.parse("2026-12-23T00:00:00.000Z"))).not.toBe("—");
  });

  it("renders malformed or unsupported date values safely", () => {
    expect(formatDate("not-a-date")).toBe("—");
    expect(formatDate({ getTime: "not a function" })).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
    expect(formatRelative(null)).toBe("—");
  });
});
