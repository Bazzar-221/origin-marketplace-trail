/**
 * DatabaseMarketplaceBrowser
 *
 * Full-featured marketplace browser with:
 * - Live-data filter sidebar (8 sections, accordion, chips)
 * - Fully server-side filtering wired to the NestJS /products API
 * - URL-synchronised state via BrowseSearch
 * - Selected filter chips above the grid
 * - Sorting dropdown
 * - Grid / list toggle
 * - Pagination
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  LayoutGrid,
  List,
  LoaderCircle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { DatabaseProductCard } from '@/components/shop/DatabaseProductCard';
import { LogoMark } from '@/components/site/Logo';
import {
  fetchFilterFacets,
  fetchPublicCategories,
  fetchPublicProducts,
  type FilterFacets,
  type PublicCategory,
  type PublicProductPage,
} from '@/lib/public-profiles-api';
import type { BrowseSearch } from '@/lib/catalog-filters';
import { cn } from '@/lib/utils';

// ─── Constants ────────────────────────────────────────────────────────────────

const SELLER_TYPE_LABELS: Record<string, string> = {
  INDIVIDUAL_ARTISAN: 'Individual Artisan',
  ARTISAN_COOPERATIVE: 'Artisan Cooperative',
  BRAND: 'Registered Brand',
  MANUFACTURER: 'Manufacturer',
  WHOLESALER: 'Wholesaler',
  AGRICULTURAL_SUPPLIER: 'Agricultural Supplier',
};

const MOQ_RANGES: Array<{ label: string; min: number; max?: number }> = [
  { label: '1 – 10 units', min: 1, max: 10 },
  { label: '11 – 50 units', min: 11, max: 50 },
  { label: '51 – 100 units', min: 51, max: 100 },
  { label: '101 – 500 units', min: 101, max: 500 },
  { label: '500+ units', min: 501 },
];

type SortOption = { value: string; label: string };
const SORT_OPTIONS: SortOption[] = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
];

// ─── Types ────────────────────────────────────────────────────────────────────

type BrowsePatch = { [K in keyof BrowseSearch]?: BrowseSearch[K] | undefined };

// ─── Accordion section ────────────────────────────────────────────────────────

function AccordionSection({
  id,
  label,
  open,
  onToggle,
  children,
}: {
  id: string;
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-[#E8E2D9]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`filter-section-${id}`}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left hover:bg-gold-soft/40 transition-colors"
      >
        <span className="text-[13px] font-semibold text-[#1E1916]">{label}</span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-[#77736C] transition-transform duration-200',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div id={`filter-section-${id}`} className="pb-3 px-4">
          {children}
        </div>
      )}
    </div>
  );
}

// ─── Multi-select checkbox list ───────────────────────────────────────────────

function CheckList({
  prefix,
  items,
  selected,
  onToggle,
}: {
  prefix: string;
  items: Array<{ value: string; label: string }>;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  if (!items.length) {
    return <p className="text-xs text-muted-foreground py-1">No options available.</p>;
  }
  return (
    <div className="flex flex-col">
      {items.map((item) => (
        <label
          key={item.value}
          htmlFor={`${prefix}-${item.value}`}
          className="flex cursor-pointer items-center gap-2.5 rounded-md py-1.5 text-[13px] text-[#3A3530] transition-colors hover:bg-gold-soft/60 -mx-1 px-1"
        >
          <Checkbox
            id={`${prefix}-${item.value}`}
            checked={selected.includes(item.value)}
            onCheckedChange={() => onToggle(item.value)}
            className="border-[#C5BDB3] data-[state=checked]:bg-primary data-[state=checked]:border-primary shrink-0"
          />
          <span className="flex-1 leading-snug">{item.label}</span>
        </label>
      ))}
    </div>
  );
}

// ─── Price range inputs ───────────────────────────────────────────────────────

function PriceRangeInputs({
  min,
  max,
  onChange,
}: {
  min: number | undefined;
  max: number | undefined;
  onChange: (min: number | undefined, max: number | undefined) => void;
}) {
  const [localMin, setLocalMin] = useState(min !== undefined ? String(min) : '');
  const [localMax, setLocalMax] = useState(max !== undefined ? String(max) : '');
  const [error, setError] = useState('');

  // Sync inbound changes (e.g. Clear All)
  useEffect(() => {
    setLocalMin(min !== undefined ? String(min) : '');
    setLocalMax(max !== undefined ? String(max) : '');
    setError('');
  }, [min, max]);

  const commit = (rawMin: string, rawMax: string) => {
    const numMin = rawMin !== '' ? parseFloat(rawMin) : undefined;
    const numMax = rawMax !== '' ? parseFloat(rawMax) : undefined;
    if (numMin !== undefined && numMax !== undefined && numMin > numMax) {
      setError('Min must not exceed max.');
      return;
    }
    setError('');
    onChange(numMin, numMax);
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <label htmlFor="price-min" className="sr-only">Minimum price</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">$</span>
            <Input
              id="price-min"
              type="number"
              min="0"
              step="1"
              placeholder="Min"
              value={localMin}
              onChange={(e) => setLocalMin(e.target.value)}
              onBlur={() => commit(localMin, localMax)}
              className="h-8 pl-5 bg-white text-[13px] placeholder:text-[#A09890]"
            />
          </div>
        </div>
        <span className="text-[11px] text-muted-foreground shrink-0">to</span>
        <div className="flex-1">
          <label htmlFor="price-max" className="sr-only">Maximum price</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground">$</span>
            <Input
              id="price-max"
              type="number"
              min="0"
              step="1"
              placeholder="Max"
              value={localMax}
              onChange={(e) => setLocalMax(e.target.value)}
              onBlur={() => commit(localMin, localMax)}
              className="h-8 pl-5 bg-white text-[13px] placeholder:text-[#A09890]"
            />
          </div>
        </div>
      </div>
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

// ─── Filter sidebar ───────────────────────────────────────────────────────────

function FilterSidebar({
  prefix,
  search,
  categories,
  facets,
  update,
  clear,
}: {
  prefix: string;
  search: BrowseSearch;
  categories: PublicCategory[];
  facets: FilterFacets | null;
  update: (patch: BrowsePatch) => void;
  clear: () => void;
}) {
  // Track which sections are open; default Categories open
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    categories: true,
    origin: false,
    sellerType: false,
    price: false,
    moq: false,
    cert: false,
    availability: false,
    verification: false,
  });
  const toggle = (id: string) =>
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  const isOpen = (id: string): boolean => openSections[id] === true;

  const selectedCategory = categories.find(
    (item) => search.cat?.includes(item.slug) || search.cat?.includes(item.id),
  );

  const toggleList = (key: 'origin' | 'cert' | 'sellerType', value: string) => {
    const current: string[] = (search[key] as string[] | undefined) ?? [];
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    update({ [key]: next.length ? next : undefined });
  };

  // MOQ range selection (single-select for simplicity; range maps to minMoq/maxMoq)
  const selectedMoqLabel = MOQ_RANGES.find(
    (r) => r.min === search.minMoq && r.max === search.maxMoq,
  )?.label;

  const selectMoq = (range: (typeof MOQ_RANGES)[number]) => {
    if (selectedMoqLabel === range.label) {
      update({ minMoq: undefined, maxMoq: undefined });
    } else {
      update({ minMoq: range.min, maxMoq: range.max });
    }
  };

  const hasAnyFilter =
    (search.cat?.length ?? 0) > 0 ||
    (search.origin?.length ?? 0) > 0 ||
    (search.cert?.length ?? 0) > 0 ||
    (search.sellerType?.length ?? 0) > 0 ||
    search.min !== undefined ||
    search.max !== undefined ||
    search.minMoq !== undefined ||
    search.maxMoq !== undefined ||
    search.inStock !== undefined ||
    search.verifiedOnly !== undefined;

  return (
    <div className="rounded-2xl border border-[#E8E2D9] bg-cream shadow-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <h2 className="flex items-center gap-2 font-sans text-[15px] font-semibold text-[#1E1916]">
          <SlidersHorizontal className="size-4 text-gold shrink-0" aria-hidden="true" />
          Filter Products
        </h2>
        {hasAnyFilter && (
          <button
            type="button"
            onClick={clear}
            className="text-xs font-semibold text-gold hover:text-gold/80 hover:underline transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      {/* ── 1. Product Categories ── */}
      <AccordionSection
        id="categories"
        label="Product Categories"
        open={isOpen('categories')}
        onToggle={() => toggle('categories')}
      >
        <CheckList
          prefix={`${prefix}-cat`}
          items={categories.map((c) => ({ value: c.slug, label: c.name }))}
          selected={selectedCategory ? [selectedCategory.slug] : []}
          onToggle={(slug) => {
            const isSelected = selectedCategory?.slug === slug;
            update({ cat: isSelected ? undefined : [slug] });
          }}
        />
      </AccordionSection>

      {/* ── 2. Country of Origin ── */}
      <AccordionSection
        id="origin"
        label="Country of Origin"
        open={isOpen('origin')}
        onToggle={() => toggle('origin')}
      >
        {facets && facets.origins.length > 0 ? (
          <CheckList
            prefix={`${prefix}-origin`}
            items={facets.origins.map((o) => ({ value: o, label: o }))}
            selected={search.origin ?? []}
            onToggle={(v) => toggleList('origin', v)}
          />
        ) : (
          <div>
            <Input
              aria-label="Filter by country or region"
              value={search.origin?.[0] ?? ''}
              onChange={(e) =>
                update({ origin: e.target.value.trim() ? [e.target.value.trim()] : undefined })
              }
              placeholder="e.g. Ethiopia"
              className="h-8 bg-white text-[13px] placeholder:text-[#A09890]"
            />
            {facets && facets.origins.length === 0 && (
              <p className="mt-1.5 text-[11px] text-muted-foreground">No origin data available yet.</p>
            )}
          </div>
        )}
      </AccordionSection>

      {/* ── 3. Brand Type / Seller Type ── */}
      <AccordionSection
        id="sellerType"
        label="Brand Type"
        open={isOpen('sellerType')}
        onToggle={() => toggle('sellerType')}
      >
        {facets && facets.sellerTypes.length > 0 ? (
          <CheckList
            prefix={`${prefix}-st`}
            items={facets.sellerTypes.map((st) => ({
              value: st,
              label: SELLER_TYPE_LABELS[st] ?? st,
            }))}
            selected={search.sellerType ?? []}
            onToggle={(v) => toggleList('sellerType', v)}
          />
        ) : (
          <p className="text-xs text-muted-foreground py-1">
            {facets ? 'No seller types available yet.' : 'Loading…'}
          </p>
        )}
      </AccordionSection>

      {/* ── 4. Price Range ── */}
      <AccordionSection
        id="price"
        label="Price Range"
        open={isOpen('price')}
        onToggle={() => toggle('price')}
      >
        <PriceRangeInputs
          min={search.min}
          max={search.max}
          onChange={(min, max) => update({ min, max })}
        />
      </AccordionSection>

      {/* ── 5. MOQ ── */}
      <AccordionSection id="moq" label="Minimum Order Quantity" open={isOpen('moq')} onToggle={() => toggle('moq')}>
        <div className="flex flex-col">
          {MOQ_RANGES.map((range) => {
            const isSelected = selectedMoqLabel === range.label;
            return (
              <label
                key={range.label}
                className="flex cursor-pointer items-center gap-2.5 rounded-md py-1.5 text-[13px] text-[#3A3530] transition-colors hover:bg-gold-soft/60 -mx-1 px-1"
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => selectMoq(range)}
                  className="border-[#C5BDB3] data-[state=checked]:bg-primary data-[state=checked]:border-primary shrink-0"
                />
                <span className="flex-1 leading-snug">{range.label}</span>
              </label>
            );
          })}
        </div>
      </AccordionSection>

      {/* ── 6. Certification ── */}
      <AccordionSection
        id="cert"
        label="Certification"
        open={isOpen('cert')}
        onToggle={() => toggle('cert')}
      >
        {facets && facets.certifications.length > 0 ? (
          <CheckList
            prefix={`${prefix}-cert`}
            items={facets.certifications.map((c) => ({ value: c, label: c }))}
            selected={search.cert ?? []}
            onToggle={(v) => toggleList('cert', v)}
          />
        ) : (
          <p className="text-xs text-muted-foreground py-1">
            {facets ? 'No certified products available yet.' : 'Loading…'}
          </p>
        )}
      </AccordionSection>

      {/* ── 7. Availability ── */}
      <AccordionSection
        id="availability"
        label="Availability"
        open={isOpen('availability')}
        onToggle={() => toggle('availability')}
      >
        <div className="flex flex-col">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-md py-1.5 text-[13px] text-[#3A3530] transition-colors hover:bg-gold-soft/60 -mx-1 px-1">
            <Checkbox
              checked={search.inStock === true}
              onCheckedChange={(checked) => update({ inStock: checked ? true : undefined })}
              className="border-[#C5BDB3] data-[state=checked]:bg-primary data-[state=checked]:border-primary shrink-0"
            />
            <span className="flex-1 leading-snug">In Stock</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-md py-1.5 text-[13px] text-[#3A3530] transition-colors hover:bg-gold-soft/60 -mx-1 px-1">
            <Checkbox
              checked={search.inStock === false}
              onCheckedChange={(checked) => update({ inStock: checked ? false : undefined })}
              className="border-[#C5BDB3] data-[state=checked]:bg-primary data-[state=checked]:border-primary shrink-0"
            />
            <span className="flex-1 leading-snug">Out of Stock</span>
          </label>
        </div>
      </AccordionSection>

      {/* ── 8. Seller Verification ── */}
      <AccordionSection
        id="verification"
        label="Seller Verification"
        open={isOpen('verification')}
        onToggle={() => toggle('verification')}
      >
        <label className="flex cursor-pointer items-center gap-2.5 rounded-md py-1.5 text-[13px] text-[#3A3530] transition-colors hover:bg-gold-soft/60 -mx-1 px-1">
          <Checkbox
            checked={search.verifiedOnly === true}
            onCheckedChange={(checked) =>
              update({ verifiedOnly: checked ? true : undefined })
            }
            className="border-[#C5BDB3] data-[state=checked]:bg-primary data-[state=checked]:border-primary shrink-0"
          />
          <span className="flex-1 leading-snug">Verified Sellers only</span>
        </label>
        <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
          All public listings are from APPROVED sellers. This toggle surfaces only sellers with the
          "Verified" badge on their profile.
        </p>
      </AccordionSection>

      {/* ── How ORIGIN Works ── */}
      <div className="border-t border-[#E8E2D9] px-4 py-4">
        <div className="flex items-start gap-3">
          <LogoMark className="size-9 shrink-0 text-gold mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-[13px] font-semibold text-[#1E1916] leading-snug">
              How ORIGIN Works
            </p>
            <p className="mt-1 text-[11px] leading-4 text-[#77736C]">
              Every product is sourced directly from verified Ethiopian artisans, makers and
              producers — with full origin transparency.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Filter chip strip ────────────────────────────────────────────────────────

function FilterChips({
  search,
  categories,
  facets,
  update,
  clear,
}: {
  search: BrowseSearch;
  categories: PublicCategory[];
  facets: FilterFacets | null;
  update: (patch: BrowsePatch) => void;
  clear: () => void;
}) {
  const chips: Array<{ key: string; label: string; remove: () => void }> = [];

  // Categories
  for (const catSlug of search.cat ?? []) {
    const cat = categories.find((c) => c.slug === catSlug || c.id === catSlug);
    chips.push({
      key: `cat-${catSlug}`,
      label: cat?.name ?? catSlug,
      remove: () => {
        const next = (search.cat ?? []).filter((c) => c !== catSlug);
        update({ cat: next.length ? next : undefined });
      },
    });
  }

  // Origins
  for (const o of search.origin ?? []) {
    chips.push({
      key: `origin-${o}`,
      label: o,
      remove: () => {
        const next = (search.origin ?? []).filter((v) => v !== o);
        update({ origin: next.length ? next : undefined });
      },
    });
  }

  // Seller types
  for (const st of search.sellerType ?? []) {
    chips.push({
      key: `st-${st}`,
      label: SELLER_TYPE_LABELS[st] ?? st,
      remove: () => {
        const next = (search.sellerType ?? []).filter((v) => v !== st);
        update({ sellerType: next.length ? next : undefined });
      },
    });
  }

  // Price
  if (search.min !== undefined || search.max !== undefined) {
    const label =
      search.min !== undefined && search.max !== undefined
        ? `Price: $${search.min}–$${search.max}`
        : search.min !== undefined
          ? `Price: $${search.min}+`
          : `Price: up to $${search.max}`;
    chips.push({ key: 'price', label, remove: () => update({ min: undefined, max: undefined }) });
  }

  // MOQ
  if (search.minMoq !== undefined || search.maxMoq !== undefined) {
    const range = MOQ_RANGES.find((r) => r.min === search.minMoq && r.max === search.maxMoq);
    chips.push({
      key: 'moq',
      label: `MOQ: ${range?.label ?? `${search.minMoq ?? 1}+`}`,
      remove: () => update({ minMoq: undefined, maxMoq: undefined }),
    });
  }

  // Certifications
  for (const c of search.cert ?? []) {
    chips.push({
      key: `cert-${c}`,
      label: c,
      remove: () => {
        const next = (search.cert ?? []).filter((v) => v !== c);
        update({ cert: next.length ? next : undefined });
      },
    });
  }

  // Availability
  if (search.inStock !== undefined) {
    chips.push({
      key: 'inStock',
      label: search.inStock ? 'In Stock' : 'Out of Stock',
      remove: () => update({ inStock: undefined }),
    });
  }

  // Verified sellers
  if (search.verifiedOnly) {
    chips.push({
      key: 'verifiedOnly',
      label: 'Verified Sellers',
      remove: () => update({ verifiedOnly: undefined }),
    });
  }

  if (!chips.length) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1 rounded-full border border-[#D5CFC9] bg-gold-soft px-2.5 py-1 text-[12px] font-medium text-[#3A3530]"
        >
          {chip.label}
          <button
            type="button"
            aria-label={`Remove filter: ${chip.label}`}
            onClick={chip.remove}
            className="ml-0.5 flex size-3.5 cursor-pointer items-center justify-center rounded-full text-[#77736C] hover:text-[#1E1916] transition-colors"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={clear}
        className="text-[12px] font-semibold text-gold hover:underline ml-1"
      >
        Clear all
      </button>
    </div>
  );
}

// ─── Main browser ─────────────────────────────────────────────────────────────

export function DatabaseMarketplaceBrowser({
  search,
  onChange,
}: {
  search: BrowseSearch;
  onChange: (next: BrowseSearch) => void;
}) {
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [page, setPage] = useState<PublicProductPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [query, setQuery] = useState(search.q ?? '');
  const [view, setView] = useState<'grid' | 'list'>(search.view === 'list' ? 'list' : 'grid');

  const category = categories.find(
    (item) => search.cat?.includes(item.slug) || search.cat?.includes(item.id),
  );

  const filterKey = useMemo(
    () =>
      JSON.stringify({
        q: search.q,
        cat: search.cat,
        origin: search.origin,
        sellerType: search.sellerType,
        cert: search.cert,
        min: search.min,
        max: search.max,
        minMoq: search.minMoq,
        maxMoq: search.maxMoq,
        inStock: search.inStock,
        verifiedOnly: search.verifiedOnly,
        sort: search.sort,
      }),
    [search],
  );

  // Sync URL → local state
  useEffect(() => {
    setQuery(search.q ?? '');
    setPageNumber(1);
    setView(search.view === 'list' ? 'list' : 'grid');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, search.view]);

  // Load categories once
  useEffect(() => {
    let alive = true;
    fetchPublicCategories()
      .then((items) => { if (alive) setCategories(items); })
      .catch(() => { if (alive) setCategories([]); });
    return () => { alive = false; };
  }, []);

  // Load facets once
  useEffect(() => {
    let alive = true;
    fetchFilterFacets()
      .then((data) => { if (alive) setFacets(data); })
      .catch(() => { if (alive) setFacets({ origins: [], certifications: [], sellerTypes: [] }); });
    return () => { alive = false; };
  }, []);

  // Load products on filter/page change
  useEffect(() => {
    let alive = true;
    const handle = window.setTimeout(() => {
      setLoading(true);
      setError('');

      // Map BrowseSearch sort → backend sortBy/sortDir
      const sortMap: Record<string, { sortBy: string; sortDir: 'asc' | 'desc' }> = {
        'price-asc': { sortBy: 'price', sortDir: 'asc' },
        'price-desc': { sortBy: 'price', sortDir: 'desc' },
        rating: { sortBy: 'rating', sortDir: 'desc' },
        popular: { sortBy: 'popular', sortDir: 'desc' },
        newest: { sortBy: 'createdAt', sortDir: 'desc' },
      };
      const { sortBy, sortDir } = sortMap[search.sort ?? 'popular'] ?? { sortBy: 'popular', sortDir: 'desc' as const };

      // Map inStock → inventoryStatus
      const inventoryStatus =
        search.inStock === true ? ('in_stock' as const) :
        search.inStock === false ? ('out_of_stock' as const) :
        undefined;

      fetchPublicProducts({
        page: pageNumber,
        limit: 24,
        ...(search.q?.trim() ? { q: search.q.trim() } : {}),
        ...(category ? { categoryId: category.id } : {}),
        ...(search.origin?.length ? { origin: search.origin[0] } : {}),
        ...(search.min !== undefined ? { minPrice: search.min } : {}),
        ...(search.max !== undefined ? { maxPrice: search.max } : {}),
        ...(search.minMoq !== undefined ? { minMoq: search.minMoq } : {}),
        ...(search.maxMoq !== undefined ? { maxMoq: search.maxMoq } : {}),
        ...(search.cert?.length ? { certifications: search.cert.join(',') } : {}),
        ...(search.sellerType?.length ? { sellerTypes: search.sellerType.join(',') } : {}),
        ...(inventoryStatus ? { inventoryStatus } : {}),
        ...(search.verifiedOnly ? { verifiedOnly: true } : {}),
        sortBy,
        sortDir,
      })
        .then((result) => {
          if (alive) { setPage(result); setLoading(false); }
        })
        .catch((reason: unknown) => {
          if (alive) {
            setError((reason as Error).message || 'Could not load marketplace products.');
            setLoading(false);
          }
        });
    }, 150);
    return () => { alive = false; window.clearTimeout(handle); };
  }, [pageNumber, filterKey, retry, category?.id]);

  const update = (patch: BrowsePatch) => {
    const merged = { ...search, ...patch };
    const next: BrowseSearch = {};
    if (merged.q) next.q = merged.q;
    if (merged.cat?.length) next.cat = merged.cat;
    if (merged.origin?.length) next.origin = merged.origin;
    if (merged.sellerType?.length) next.sellerType = merged.sellerType;
    if (merged.cert?.length) next.cert = merged.cert;
    if (merged.merchant?.length) next.merchant = merged.merchant;
    if (merged.min !== undefined) next.min = merged.min;
    if (merged.max !== undefined) next.max = merged.max;
    if (merged.minMoq !== undefined) next.minMoq = merged.minMoq;
    if (merged.maxMoq !== undefined) next.maxMoq = merged.maxMoq;
    if (merged.inStock !== undefined) next.inStock = merged.inStock;
    if (merged.verifiedOnly) next.verifiedOnly = merged.verifiedOnly;
    if (merged.tab) next.tab = merged.tab;
    if (merged.sort) next.sort = merged.sort;
    if (merged.view) next.view = merged.view;
    setPageNumber(1);
    onChange(next);
  };

  const clear = () => { setPageNumber(1); onChange({}); };

  const sharedFilterProps = { search, categories, facets, update, clear };

  const totalActive = page?.total ?? 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* ── Desktop sidebar ── */}
      <aside aria-label="Product filters" className="hidden self-start lg:block">
        <FilterSidebar prefix="side" {...sharedFilterProps} />
      </aside>

      {/* ── Product grid + toolbar ── */}
      <div className="min-w-0">
        {/* Toolbar row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div
            role="tablist"
            aria-label="Product collections"
            className="flex w-full min-w-0 gap-1 overflow-x-auto sm:w-auto sm:flex-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected="true"
              className="shrink-0 border-b-2 border-gold px-2 py-2 text-[13px] font-semibold"
            >
              All Products
            </button>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {/* Mobile filter drawer */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal />
                  Filters
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[300px] overflow-y-auto pt-10 px-3 pb-6">
                <SheetHeader>
                  <SheetTitle className="sr-only">Filter products</SheetTitle>
                </SheetHeader>
                <FilterSidebar prefix="mobile" {...sharedFilterProps} />
              </SheetContent>
            </Sheet>

            {/* Search */}
            <Input
              className="h-8 w-40 bg-card text-xs sm:w-56"
              aria-label="Search products"
              placeholder="Search products"
              value={query}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                update({ q: v.trim() || undefined });
              }}
            />

            {/* Sort */}
            <Select
              value={search.sort ?? 'popular'}
              onValueChange={(v) => update({ sort: v === 'popular' ? undefined : v })}
            >
              <SelectTrigger aria-label="Sort products" className="h-8 w-[180px] bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Grid / list toggle */}
            <div role="group" aria-label="Layout" className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={view === 'grid'}
                onClick={() => { setView('grid'); update({ view: undefined }); }}
                className={cn(
                  'flex size-8 items-center justify-center rounded-md hover:bg-gold-soft',
                  view === 'grid' ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={view === 'list'}
                onClick={() => { setView('list'); update({ view: 'list' }); }}
                className={cn(
                  'flex size-8 items-center justify-center rounded-md hover:bg-gold-soft',
                  view === 'list' ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Active filter chips */}
        <FilterChips {...sharedFilterProps} />

        {/* Search query echo */}
        {search.q && (
          <p className="mt-3 text-sm">
            Results for <strong>"{search.q}"</strong>
          </p>
        )}

        {/* Result count */}
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          {loading
            ? 'Loading products…'
            : (
              <>
                Showing{' '}
                <span className="font-semibold text-foreground">{totalActive}</span>{' '}
                {totalActive === 1 ? 'product' : 'products'}
              </>
            )}
        </p>

        {/* Results */}
        {error ? (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4" />
              {error}
            </div>
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => setRetry((v) => v + 1)}
            >
              Retry
            </Button>
          </div>
        ) : loading ? (
          <div
            role="status"
            className="mt-3 animate-pulse rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground"
          >
            <LoaderCircle className="mr-2 inline size-4 animate-spin" />
            Loading approved products…
          </div>
        ) : !page?.items.length ? (
          <div className="mt-3 rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <p className="font-semibold">No products match these filters.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your filters or clearing them to see all products.
            </p>
            <Button variant="outline" className="mt-4" onClick={clear}>
              Clear all filters
            </Button>
          </div>
        ) : (
          <>
            <div
              className={cn(
                'mt-3 grid gap-3',
                view === 'list'
                  ? 'grid-cols-1'
                  : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
              )}
            >
              {page.items.map((product) => (
                <DatabaseProductCard key={product.id} product={product} layout={view} />
              ))}
            </div>

            {page.totalPages > 1 && (
              <div className="mt-5 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  Page {page.page} of {page.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={pageNumber <= 1}
                    onClick={() => setPageNumber((v) => v - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    disabled={pageNumber >= page.totalPages}
                    onClick={() => setPageNumber((v) => v + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
