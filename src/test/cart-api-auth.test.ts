import { afterEach, describe, expect, it, vi } from "vitest";
import { createOrder } from "@/lib/cart-api";
import { apiRequest } from "@/lib/api-client";

describe("authenticated order requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("sends the stored access token on POST /orders through the shared API client", async () => {
    sessionStorage.setItem("access_token", "valid-customer-access-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      data: { id: "order-1" },
    }), { status: 201, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(createOrder("address-1")).resolves.toEqual({ id: "order-1" });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/orders$/);
    expect(options.method).toBe("POST");
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer valid-customer-access-token");
    expect(options.body).toBe(JSON.stringify({ addressId: "address-1" }));
  });

  it("does not allow a caller header to shadow the active session token", async () => {
    sessionStorage.setItem("access_token", "valid-customer-access-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: {} }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/orders", { headers: { Authorization: "Bearer stale-token" } });

    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("Authorization"))
      .toBe("Bearer valid-customer-access-token");
  });

  it("clears a rejected session and returns a sign-in message on 401", async () => {
    sessionStorage.setItem("access_token", "expired-customer-access-token");
    sessionStorage.setItem("refresh_token", "refresh-token");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: false, message: "Authentication required.",
    }), { status: 401, headers: { "Content-Type": "application/json" } })));

    await expect(createOrder()).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      message: "Your session has expired or is no longer valid. Please sign in again.",
    });
    expect(sessionStorage.getItem("access_token")).toBeNull();
    expect(sessionStorage.getItem("refresh_token")).toBeNull();
  });
});
