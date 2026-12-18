import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";

import { PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { makers } from "@/data/catalog";
import { getMakerProducts } from "@/lib/discovery";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/maker-stories")({
  head: () =>
    pageMeta(
      "Maker Stories",
      "Meet the Ethiopian weavers, coffee growers and leather craftspeople who sell through ORIGIN.",
    ),
  component: MakerStoriesPage,
});

function MakerStoriesPage() {
  return (
    <PageShell
      eyebrow="Meet the makers"
      title="Maker Stories"
      intro="Behind every product is a workshop, a cooperative or a family farm. These are a few of them."
    >
      <div className="flex flex-col gap-8">
        {makers.map((m, i) => {
          const associatedProducts = getMakerProducts(m);

          return (
            <article
              key={m.slug}
              id={m.slug}
              className="grid scroll-mt-32 overflow-hidden rounded-xl border border-border bg-card shadow-card md:grid-cols-2"
            >
              <img
                src={m.image}
                alt={`${m.name}, ${m.location}`}
                width={900}
                height={675}
                loading={i === 0 ? "eager" : "lazy"}
                className={`aspect-[4/3] size-full object-cover ${i % 2 === 1 ? "md:order-2" : ""}`}
              />
              <div className="flex flex-col justify-center p-6 lg:p-10">
                <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
                  {m.craft}
                </p>
                <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">{m.name}</h2>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4 text-gold" aria-hidden="true" />
                  {m.location}
                </p>
                <p className="mt-4 leading-7">{m.story}</p>
                {associatedProducts.length > 0 && (
                  <section aria-label={`${m.name} catalog products`} className="mt-5">
                    <h3 className="text-sm font-semibold">Related catalog products</h3>
                    <ul className="mt-2 flex flex-col gap-2">
                      {associatedProducts.map((product) => (
                        <li key={product.id}>
                          <Link
                            to="/products/$productId"
                            params={{ productId: product.id }}
                            className="flex items-center justify-between gap-3 rounded-lg bg-cream px-3 py-2.5 text-sm transition hover:text-primary"
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{product.name}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                Listed by {product.merchant} · {product.category}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs font-semibold">View</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <Link
                  to="/marketplace"
                  search={{ q: m.shopQuery }}
                  className={buttonVariants({
                    variant: "default",
                    className: "mt-5 self-start rounded-full",
                  })}
                >
                  Shop this maker
                </Link>
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Stories and portraits are illustrative examples for this demo.
      </p>
    </PageShell>
  );
}
