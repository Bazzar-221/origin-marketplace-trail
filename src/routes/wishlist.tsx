import { createFileRoute, Link } from "@tanstack/react-router";

import { PageShell } from "@/components/site/PageShell";
import { ProductCard } from "@/components/shop/ProductCard";
import { buttonVariants } from "@/components/ui/button";
import { products } from "@/data/catalog";
import { useShop } from "@/lib/shop-context";

export const Route = createFileRoute("/wishlist")({
  head: () => ({
    meta: [
      { title: "Your Wishlist | ORIGIN" },
      { name: "description", content: "Products saved to your ORIGIN wishlist." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WishlistPage,
});

function WishlistPage() {
  const { wishlist } = useShop();
  const savedProducts = products.filter((product) => wishlist.includes(product.id));

  return (
    <PageShell title="Your Wishlist" intro="Products you have saved for later.">
      {savedProducts.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {savedProducts.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-semibold">Your wishlist is empty.</p>
          <Link
            to="/marketplace"
            className={buttonVariants({ variant: "default", className: "mt-4 rounded-full" })}
          >
            Explore the marketplace
          </Link>
        </div>
      )}
    </PageShell>
  );
}
