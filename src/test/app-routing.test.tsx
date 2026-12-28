import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches a product detail route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/products/yirgacheffe-coffee");

    expect(matches.at(-1)?.routeId).toBe("/products/$productId");
  });

  it("matches /products to the marketplace redirect index", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/products/");

    expect(matches.at(-1)?.routeId).toBe("/products/");
  });

  it("matches the marketplace listing route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/marketplace");

    expect(matches.at(-1)?.routeId).toBe("/marketplace");
  });

  it("matches seller storefront routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/sellers/cooperative-example").at(-1)?.routeId).toBe("/sellers/$slug");
  });

  it("matches brand store routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/brands/origin-brand").at(-1)?.routeId).toBe("/brands/$slug");
  });

  it("matches the wishlist route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/wishlist");

    expect(matches.at(-1)?.routeId).toBe("/wishlist");
  });
});
