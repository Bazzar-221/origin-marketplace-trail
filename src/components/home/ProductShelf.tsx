import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

import { ProductCard, type ProductCollectionCard } from "@/components/shop/ProductCard";
import type { Product } from "@/data/catalog";
import type { BrowseSearch } from "@/lib/catalog-filters";
import { cn } from "@/lib/utils";

export type ProductShelfCard =
  | { key: string; kind: "product"; product: Product }
  | { key: string; kind: "collection"; collection: ProductCollectionCard };

export interface ProductShelfTab {
  id: string;
  label: string;
}

export function ProductShelf({
  sectionId,
  title,
  eyebrow,
  description,
  viewAllLabel,
  viewAllSearch = {},
  cards,
  cardListLabel,
  tabs,
  tabsLabel,
  activeTab,
  onTabChange,
  horizontalCards = false,
  fullBleedCollectionCards = false,
  emptyMessage = "No products are available in this collection yet.",
}: {
  sectionId: string;
  title: string;
  eyebrow?: string;
  description?: string;
  viewAllLabel: string;
  viewAllSearch?: BrowseSearch;
  cards: ProductShelfCard[];
  cardListLabel: string;
  tabs?: ProductShelfTab[];
  tabsLabel?: string;
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  horizontalCards?: boolean;
  fullBleedCollectionCards?: boolean;
  emptyMessage?: string;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [canScrollForward, setCanScrollForward] = useState(false);
  const [canScrollBackward, setCanScrollBackward] = useState(false);

  useEffect(() => {
    if (!horizontalCards) return;
    const list = listRef.current;
    if (!list) return;

    const updateScrollState = () => {
      setCanScrollBackward(list.scrollLeft > 1);
      setCanScrollForward(list.scrollLeft + list.clientWidth < list.scrollWidth - 1);
    };

    updateScrollState();
    list.addEventListener("scroll", updateScrollState, { passive: true });
    const handleWheel = (event: WheelEvent) => {
      if (list.scrollWidth <= list.clientWidth) return;
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault();
        list.scrollLeft += event.deltaY;
      }
    };
    list.addEventListener("wheel", handleWheel, { passive: false });
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(list);
    return () => {
      list.removeEventListener("scroll", updateScrollState);
      list.removeEventListener("wheel", handleWheel);
      observer.disconnect();
    };
  }, [cards.length, horizontalCards]);

  function scrollProducts(direction: -1 | 1) {
    listRef.current?.scrollBy({
      left: direction * (listRef.current.clientWidth * 0.8),
      behavior: "smooth",
    });
  }

  return (
    <section id={sectionId} aria-labelledby={`${sectionId}-title`} className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-semibold tracking-[0.16em] text-gold uppercase">{eyebrow}</p>
          )}
          <h2
            id={`${sectionId}-title`}
            className={cn("font-display text-2xl font-semibold sm:text-[28px]", eyebrow && "mt-1")}
          >
            {title}
          </h2>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
          )}
          {tabs && activeTab !== undefined && onTabChange && (
            <div
              role="tablist"
              aria-label={tabsLabel ?? `${title} filters`}
              className="no-scrollbar mt-2 flex max-w-full gap-1 overflow-x-auto"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => onTabChange(tab.id)}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                    activeTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-gold-soft hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/marketplace"
            search={viewAllSearch}
            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary hover:underline sm:text-sm"
          >
            {viewAllLabel} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          {horizontalCards && (
            <div className="hidden gap-1 sm:flex">
              <button
                type="button"
                aria-label={`Previous ${title.toLowerCase()}`}
                disabled={horizontalCards && !canScrollBackward}
                onClick={() => scrollProducts(-1)}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-gold-soft hover:text-foreground disabled:cursor-default disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Next ${title.toLowerCase()}`}
                disabled={horizontalCards && !canScrollForward}
                onClick={() => scrollProducts(1)}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-gold-soft hover:text-foreground disabled:cursor-default disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
      {cards.length ? (
        <div className={cn("relative", horizontalCards && "mt-4")}>
          <ul
            ref={listRef}
            tabIndex={horizontalCards ? 0 : undefined}
            aria-label={cardListLabel}
            aria-describedby={horizontalCards ? `${sectionId}-scroll-hint` : undefined}
            onKeyDown={
              horizontalCards
                ? (event) => {
                    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                      event.preventDefault();
                      scrollProducts(event.key === "ArrowRight" ? 1 : -1);
                    }
                  }
                : undefined
            }
            className={cn(
              "no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0",
              horizontalCards
                ? "snap-mandatory scroll-smooth overscroll-x-contain touch-pan-x"
                : "mt-4 sm:grid sm:grid-cols-2 sm:overflow-visible md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
            )}
          >
            {cards.map((card) => (
              <li
                key={card.key}
                className={cn(
                  "shrink-0 snap-start",
                  horizontalCards ? "w-61.25" : "w-61.25 sm:w-auto",
                )}
              >
                {card.kind === "product" ? (
                  <ProductCard product={card.product} showTrustSignals={false} />
                ) : (
                  <ProductCard
                    variant="collection"
                    collection={card.collection}
                    fullBleed={fullBleedCollectionCards}
                  />
                )}
              </li>
            ))}
          </ul>
          {horizontalCards && canScrollForward && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 hidden w-16 bg-linear-to-l from-background/95 to-transparent sm:block"
            />
          )}
          {horizontalCards && (
            <span id={`${sectionId}-scroll-hint`} className="sr-only">
              Scroll horizontally or use the left and right arrow keys to view more cards.
            </span>
          )}
        </div>
      ) : (
        <p className="mt-4 rounded-lg border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      )}
    </section>
  );
}
