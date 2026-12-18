import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight } from "lucide-react";

import coffeeImg from "@/assets/coffee-bag.jpg.asset.json";
import textileImg from "@/assets/textile.jpg.asset.json";
import { homeCategories } from "@/data/catalog";

const browseTiles = [
  ...homeCategories.map((category) => ({
    key: category.name,
    label: category.shortName,
    image: category.image,
    search: category.name === "Coffee Ceremony" ? { q: "Jebena" } : { cat: [category.id] },
  })),
  { key: "new-arrivals", label: "New Arrivals", image: textileImg.url, search: { tab: "new" } },
  {
    key: "ette-collection",
    label: "ETTE Collection",
    image: coffeeImg.url,
    search: { tab: "ette" },
  },
];

export function CategoryRow() {
  return (
    <section aria-labelledby="categories-title">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id="categories-title" className="font-display text-2xl font-semibold sm:text-[28px]">
          Shop Categories &amp; Collections
        </h2>
        <Link
          to="/marketplace"
          className="inline-flex whitespace-nowrap items-center gap-1 text-xs font-semibold text-primary hover:underline sm:text-sm"
        >
          View all <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <nav aria-label="Browse categories and collections">
        <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-8">
          {browseTiles.map((tile) => (
            <li key={tile.key} className="w-36 shrink-0 snap-start sm:w-auto">
              <Link
                to="/marketplace"
                search={tile.search}
                className="group block h-full overflow-hidden rounded-xl border border-border bg-cream shadow-card transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <span className="block aspect-4/3 overflow-hidden bg-muted">
                  <img
                    src={tile.image}
                    alt=""
                    width={900}
                    height={675}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </span>
                <span className="flex min-h-11 items-center justify-between gap-1.5 px-2.5 text-left text-xs leading-4 font-semibold sm:px-3 sm:text-sm">
                  <span>{tile.label}</span>
                  <ArrowRight
                    className="size-3.5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
