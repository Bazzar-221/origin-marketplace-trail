import { useState, type ReactNode } from "react";
import { ChevronDown, LayoutGrid, List, SlidersHorizontal } from "lucide-react";

import { ProductCard } from "@/components/shop/ProductCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import {
  MAX_PRICE_USD,
  categories,
  certificationOptions,
  collectionLabels,
  merchantTypeLabels,
  originOptions,
  products,
  type CollectionId,
  type MerchantType,
} from "@/data/catalog";
import { filterProducts, sortLabels, type BrowseSearch, type SortId } from "@/lib/catalog-filters";
import { formatPrice } from "@/lib/currency";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

type ListKey = "cat" | "origin" | "merchant" | "cert";
type Patch = { [K in keyof BrowseSearch]?: BrowseSearch[K] | undefined };

/** Drops empty values so the URL only carries active filters. */
function clean(input: Patch): BrowseSearch {
  const out: BrowseSearch = {};
  if (input.q) out.q = input.q;
  if (input.cat?.length) out.cat = input.cat;
  if (input.origin?.length) out.origin = input.origin;
  if (input.merchant?.length) out.merchant = input.merchant;
  if (input.cert?.length) out.cert = input.cert;
  if (input.max !== undefined) out.max = input.max;
  if (input.tab) out.tab = input.tab;
  if (input.sort) out.sort = input.sort;
  if (input.view) out.view = input.view;
  return out;
}

const collectionTabs = (["featured", "best", "new", "ette"] as CollectionId[]).map((id) => ({
  id,
  label: collectionLabels[id],
}));
const merchantTypes = Object.keys(merchantTypeLabels) as MerchantType[];
const sortIds: SortId[] = ["popular", "newest", "price-asc", "price-desc"];
const sortOptions: Record<SortId, string> = { ...sortLabels, popular: "Popularity" };
function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-semibold">{title}</legend>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </fieldset>
  );
}

function FilterPanel({
  idPrefix,
  search,
  update,
  reset,
}: {
  idPrefix: string;
  search: BrowseSearch;
  update: (patch: Patch) => void;
  reset: () => void;
}) {
  const { currency } = useShop();
  const [price, setPrice] = useState(search.max ?? MAX_PRICE_USD);

  function option(key: ListKey, value: string, label: string, count: number) {
    const selected = search[key] ?? [];
    const checked = selected.includes(value);
    const id = `${idPrefix}-${key}-${value.replace(/\s+/g, "-")}`;
    return (
      <div key={value} className="flex items-center gap-2">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={() =>
            update({ [key]: checked ? selected.filter((v) => v !== value) : [...selected, value] })
          }
        />
        <label htmlFor={id} className="cursor-pointer text-[13px]">
          {label} <span className="text-muted-foreground">({count})</span>
        </label>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-sans text-[15px] font-semibold">
          <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
          Filter Products
        </h2>
        <button
          type="button"
          onClick={reset}
          className="cursor-pointer rounded text-xs font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          Reset All
        </button>
      </div>

      <FilterGroup title="Product Categories">
        {categories.map((c) =>
          option("cat", c.id, c.shortName, products.filter((p) => p.category === c.id).length),
        )}
      </FilterGroup>
      <FilterGroup title="Country of Origin / Region">
        {originOptions.map((o) =>
          option("origin", o, o, products.filter((p) => p.origin === o).length),
        )}
      </FilterGroup>
      <FilterGroup title="Brand / Merchant Type">
        {merchantTypes.map((m) =>
          option(
            "merchant",
            m,
            merchantTypeLabels[m],
            products.filter((p) => p.merchantType === m).length,
          ),
        )}
      </FilterGroup>
      <FilterGroup title="Certification">
        {certificationOptions.map((c) =>
          option("cert", c, c, products.filter((p) => p.certifications.includes(c)).length),
        )}
      </FilterGroup>
      <FilterGroup title="Price Range">
        <Slider
          aria-label="Maximum price"
          min={10}
          max={MAX_PRICE_USD}
          step={5}
          value={[price]}
          onValueChange={(v) => setPrice(v[0] ?? MAX_PRICE_USD)}
          onValueCommit={(v) => {
            const next = v[0] ?? MAX_PRICE_USD;
            update({ max: next >= MAX_PRICE_USD ? undefined : next });
          }}
          className="mt-2"
        />
        <p className="flex justify-between text-xs text-muted-foreground">
          <span>{formatPrice(0, currency)}</span>
          <span>
            Up to {formatPrice(price, currency)}
            {price >= MAX_PRICE_USD ? "+" : ""}
          </span>
        </p>
      </FilterGroup>
      <FilterGroup title="Availability">
        <div className="flex items-start gap-2">
          <Checkbox id={`${idPrefix}-availability`} disabled aria-label="In stock availability" />
          <label
            htmlFor={`${idPrefix}-availability`}
            className="cursor-not-allowed text-[13px] text-muted-foreground"
          >
            In stock
          </label>
        </div>
        <p className="text-[11px] leading-4 text-muted-foreground">
          Inventory data is not connected yet.
        </p>
      </FilterGroup>
      <p className="mt-4 text-[11px] leading-4 text-muted-foreground">
        Certification labels are demo data, not verified records.
      </p>
    </div>
  );
}

export function ProductBrowser({
  search,
  onChange,
  defaultTab,
  aside,
}: {
  search: BrowseSearch;
  onChange: (next: BrowseSearch) => void;
  defaultTab: "featured" | "all";
  aside?: ReactNode;
}) {
  const tabs =
    defaultTab === "all"
      ? [{ id: "all", label: "All Products" }, ...collectionTabs]
      : collectionTabs;
  const activeTab = search.tab ?? defaultTab;
  const view = search.view === "list" ? "list" : "grid";
  const sort = search.sort ?? "popular";
  const results = filterProducts(products, { ...search, tab: activeTab });

  const update = (patch: Patch) => onChange(clean({ ...search, ...patch }));
  const reset = () => onChange(clean({ tab: search.tab, sort: search.sort, view: search.view }));
  const activeCount =
    (search.cat?.length ?? 0) +
    (search.origin?.length ?? 0) +
    (search.merchant?.length ?? 0) +
    (search.cert?.length ?? 0) +
    (search.max !== undefined ? 1 : 0);
  // Remount the panel when the price filter is cleared from outside so its slider resets.
  const panelKey = String(search.max ?? "all");

  return (
    <div
      className={cn(
        "grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]",
        aside && "xl:grid-cols-[250px_minmax(0,1fr)_245px]",
      )}
    >
      <aside aria-label="Product filters" className="hidden self-start lg:block">
        <div className="rounded-xl border border-border bg-card p-4 shadow-card">
          <FilterPanel
            key={panelKey}
            idPrefix="side"
            search={search}
            update={update}
            reset={reset}
          />
        </div>
      </aside>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div
            role="tablist"
            aria-label="Product collections"
            className="no-scrollbar -mx-1 flex w-full min-w-0 gap-1 overflow-x-auto px-1 sm:w-auto sm:flex-1"
          >
            {tabs.map((t) => {
              const selected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => update({ tab: t.id === defaultTab ? undefined : t.id })}
                  className={cn(
                    "shrink-0 cursor-pointer border-b-2 px-2 py-2 text-[13px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                    selected
                      ? "border-gold font-semibold text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal aria-hidden="true" />
                  Filters{activeCount > 0 ? ` (${activeCount})` : ""}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[300px] overflow-y-auto pt-12">
                <SheetHeader>
                  <SheetTitle className="sr-only">Filter products</SheetTitle>
                </SheetHeader>
                <div className="rounded-xl border border-border bg-card p-4 shadow-card">
                  <FilterPanel
                    key={panelKey}
                    idPrefix="drawer"
                    search={search}
                    update={update}
                    reset={reset}
                  />
                </div>
              </SheetContent>
            </Sheet>

            <Select
              value={sort}
              onValueChange={(v) => update({ sort: v === "popular" ? undefined : v })}
            >
              <SelectTrigger aria-label="Sort products" className="h-8 w-[160px] bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sortIds.map((id) => (
                  <SelectItem key={id} value={id}>
                    {sortOptions[id]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div role="group" aria-label="Layout" className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                onClick={() => update({ view: undefined })}
                className={cn(
                  "flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                  view === "grid" ? "text-primary" : "text-muted-foreground",
                )}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={view === "list"}
                onClick={() => update({ view: "list" })}
                className={cn(
                  "flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                  view === "list" ? "text-primary" : "text-muted-foreground",
                )}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {search.q && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span>
              Results for <strong>“{search.q}”</strong>
            </span>
            <button
              type="button"
              onClick={() => update({ q: undefined })}
              className="cursor-pointer rounded font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              Clear search
            </button>
          </p>
        )}

        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Showing <span className="font-semibold text-foreground">{results.length}</span>{" "}
          {results.length === 1 ? "product" : "products"}
        </p>

        {results.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <p className="font-semibold">No products match these filters.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another collection or clear your filters.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => onChange(clean({ view: search.view }))}
            >
              Clear everything
            </Button>
          </div>
        ) : (
          <div
            className={cn(
              "mt-3 grid gap-3",
              view === "list"
                ? "grid-cols-1"
                : "grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5",
            )}
          >
            {results.map((p) => (
              <ProductCard key={p.id} product={p} layout={view} showTrustSignals={false} />
            ))}
          </div>
        )}
      </div>

      {aside && <div className="lg:col-span-2 xl:col-span-1">{aside}</div>}
    </div>
  );
}
