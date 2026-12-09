import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { categories } from "@/data/catalog";

export function CategoryRow() {
  return (
    <nav aria-label="Product categories">
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {categories.map((c) => (
          <li key={c.id} className="w-[230px] shrink-0 snap-start lg:w-auto">
            <Link
              to="/marketplace"
              search={{ cat: [c.id] }}
              className="group flex h-[84px] items-center overflow-hidden rounded-xl border border-border bg-card shadow-card transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <img
                src={c.image}
                alt=""
                width={900}
                height={675}
                className="h-full w-[42%] shrink-0 object-cover"
              />
              <span className="flex min-w-0 flex-1 items-center gap-1.5 px-3 text-sm leading-5 2xl:text-[15px] font-semibold">
                <span className="min-w-0">{c.name}</span>
                <ArrowRight
                  className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
