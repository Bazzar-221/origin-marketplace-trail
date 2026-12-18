import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { AccountProvider, useAccount } from "@/lib/account-context";

const ACCOUNTS_KEY = "origin-demo-accounts-v1";
const SESSION_KEY = "origin-demo-session-v1";

const storedBuyer = {
  id: "buyer-1",
  role: "buyer",
  email: "buyer@example.com",
  displayName: "A Buyer",
  country: "Ethiopia",
  createdAt: "2026-01-01T00:00:00.000Z",
  passwordSalt: "salt",
  passwordHash: "hash",
};

function SessionStatus() {
  const { account, ready } = useAccount();
  return <output>{ready ? (account?.email ?? "signed out") : "restoring"}</output>;
}

function renderSession() {
  return render(
    <AccountProvider>
      <SessionStatus />
    </AccountProvider>,
  );
}

describe("account session persistence", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("restores the signed-in account after the provider remounts", async () => {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([storedBuyer]));
    localStorage.setItem(SESSION_KEY, storedBuyer.id);

    const firstMount = renderSession();
    expect(await screen.findByText("buyer@example.com")).toBeInTheDocument();
    firstMount.unmount();

    renderSession();
    expect(await screen.findByText("buyer@example.com")).toBeInTheDocument();
  });

  it("updates the shared account state when another tab changes the session", async () => {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([storedBuyer]));
    localStorage.setItem(SESSION_KEY, storedBuyer.id);
    renderSession();
    expect(await screen.findByText("buyer@example.com")).toBeInTheDocument();

    localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));

    await waitFor(() => expect(screen.getByText("signed out")).toBeInTheDocument());
  });
});
