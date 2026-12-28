import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AccountProvider, useAccount } from "@/lib/account-context";

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ apiRequest: apiRequestMock }));

const backendUser = {
  id: "user-db-id", email: "buyer@example.com", role: "BUYER", roles: ["BUYER"], status: "ACTIVE", emailVerified: true,
  avatarUrl: null, createdAt: "2026-01-01T00:00:00.000Z", displayName: "A Buyer", country: "Ethiopia", phone: null,
  buyerType: "INDIVIDUAL", businessName: null, businessType: null, sellerProfile: null, businessProfile: null,
  addresses: [], preferences: {},
};

function SessionStatus() {
  const { account, ready } = useAccount();
  return <output>{ready ? (account?.email ?? "signed out") : "restoring"}</output>;
}
function renderSession() { return render(<AccountProvider><SessionStatus /></AccountProvider>); }

describe("account session uses the backend as its source of truth", () => {
  beforeEach(() => { sessionStorage.clear(); apiRequestMock.mockReset(); });
  afterEach(cleanup);

  it("restores a token-backed session from GET /users/me", async () => {
    sessionStorage.setItem("access_token", "session-token");
    apiRequestMock.mockResolvedValueOnce(backendUser);
    renderSession();
    expect(await screen.findByText("buyer@example.com")).toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledWith("/users/me");
  });

  it("restores an authenticated session when the backend says email verification is pending", async () => {
    sessionStorage.setItem("access_token", "unverified-session-token");
    apiRequestMock.mockResolvedValueOnce({ ...backendUser, emailVerified: false });
    renderSession();
    expect(await screen.findByText("buyer@example.com")).toBeInTheDocument();
    expect(sessionStorage.getItem("access_token")).toBe("unverified-session-token");
  });

  it("clears a stale session token when the backend rejects it", async () => {
    sessionStorage.setItem("access_token", "expired-token");
    apiRequestMock.mockRejectedValueOnce(new Error("Unauthorized"));
    renderSession();
    expect(await screen.findByText("signed out")).toBeInTheDocument();
    expect(sessionStorage.getItem("access_token")).toBeNull();
  });

  it("does not restore accounts from browser localStorage", async () => {
    localStorage.setItem("origin-demo-accounts-v1", JSON.stringify([backendUser]));
    localStorage.setItem("origin-demo-session-v1", backendUser.id);
    renderSession();
    expect(await screen.findByText("signed out")).toBeInTheDocument();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });
});
