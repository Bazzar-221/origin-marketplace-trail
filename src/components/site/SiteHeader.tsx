import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ChevronDown,
  Globe,
  Heart,
  Menu,
  Minus,
  Plus,
  Search,
  ScanLine,
  ShoppingCart,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/site/Logo";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { categories, products } from "@/data/catalog";
import { currencies, currencySymbols, formatPrice, type Currency } from "@/lib/currency";
import { useShop, type Language } from "@/lib/shop-context";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";

const languages: { id: Language; label: string }[] = [
  { id: "EN", label: "English" },
  { id: "AM", label: "አማርኛ (Amharic)" },
  { id: "FR", label: "Français" },
];

const navLinkClass =
  "rounded-md px-1.5 py-2 text-[11px] font-medium whitespace-nowrap text-foreground transition-colors hover:bg-gold-soft focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring xl:px-2 xl:text-xs";

function SearchForm({
  className,
  onDone,
  id = onDone ? "site-search-mobile" : "site-search",
}: {
  className?: string;
  onDone?: () => void;
  id?: string;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    void navigate({ to: "/marketplace", search: q ? { q } : {} });
    onDone?.();
  }

  return (
    <form onSubmit={submit} role="search" className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <input
        id={id}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        maxLength={80}
        placeholder="Search products, makers and brands..."
        className="h-10 w-full rounded-full border border-input bg-card pr-11 pl-4 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-foreground hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <Search className="size-4" />
      </button>
    </form>
  );
}

function CurrencySelector({
  currency,
  setCurrency,
  onDark = false,
}: {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  onDark?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Currency: ${currency}`}
        className={cn(
          "flex min-h-9 cursor-pointer items-center gap-1 rounded px-2 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
          onDark ? "hover:text-gold" : "hover:bg-gold-soft",
        )}
      >
        {currency} <ChevronDown className="size-3" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {currencies.map((item) => (
          <DropdownMenuItem key={item} onSelect={() => setCurrency(item)}>
            {item} {currencySymbols[item]} {item === currency ? "· Selected" : ""}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LanguageSelector({
  language,
  onChoose,
  onDark = false,
}: {
  language: Language;
  onChoose: (id: Language, label: string) => void;
  onDark?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Language: ${language}`}
        className={cn(
          "flex min-h-9 cursor-pointer items-center gap-1 rounded px-2 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
          onDark ? "hover:text-gold" : "hover:bg-gold-soft",
        )}
      >
        <Globe className="size-4" aria-hidden="true" />
        {language}
        <ChevronDown className="size-3" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {languages.map((item) => (
          <DropdownMenuItem key={item.id} onSelect={() => onChoose(item.id, item.label)}>
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const { account, ready } = useAccount();
  const { currency, setCurrency, language, setLanguage, cart, cartCount, setQuantity, wishlist } =
    useShop();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const isMarketplacePage = pathname === "/marketplace" || pathname === "/wholesale";
  const isHomePage = pathname === "/";
  const accountPath =
    ready && account
      ? account.role === "seller" && !account.sellerCategory
        ? "/seller/onboarding"
        : account.role === "seller"
          ? "/dashboard/seller"
          : account.role === "wholesale-buyer"
            ? "/dashboard/wholesale"
            : "/dashboard/buyer"
      : "/account";
  const marketplaceActive = pathname === "/" || pathname.startsWith("/marketplace");
  const cartLines = useMemo(
    () =>
      products.flatMap((product) => {
        const qty = cart[product.id] ?? 0;
        return qty > 0 ? [{ product, qty }] : [];
      }),
    [cart],
  );
  const cartSubtotal = cartLines.reduce((sum, { product, qty }) => sum + product.priceUsd * qty, 0);

  function chooseLanguage(id: Language, label: string) {
    setLanguage(id);
    if (id !== "EN") toast.info(`${label} is coming soon — showing English for now.`);
  }

  return (
    <header className={cn("sticky top-0 z-40 bg-background shadow-xs", isHomePage && "bg-white")}>
      {!isMarketplacePage && !isHomePage && (
        <div className="bg-primary text-primary-foreground">
          <div className="container-page flex min-h-8 items-center gap-3 text-[11px]">
            <p className="hidden min-w-0 flex-1 truncate md:block">
              Authentic Ethiopian Products <span aria-hidden="true">·</span> Global Marketplace
            </p>
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <Link
                to="/orders"
                className="hidden rounded-sm hover:text-gold focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-hidden sm:inline"
              >
                Track Order
              </Link>
              <CurrencySelector currency={currency} setCurrency={setCurrency} onDark />
              <LanguageSelector language={language} onChoose={chooseLanguage} onDark />
            </div>
          </div>
        </div>
      )}

      <div className="border-b border-border">
        <div
          className={cn(
            "container-page flex min-h-16 items-center gap-2 py-2 lg:gap-3",
            isMarketplacePage && "max-w-none",
          )}
        >
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              aria-label="Open menu"
              className={cn(
                "flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border hover:bg-gold-soft",
                isMarketplacePage ? "2xl:hidden" : "xl:hidden",
              )}
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-75 overflow-y-auto">
              <SheetHeader>
                <SheetTitle className="font-display text-primary">ORIGIN</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-4 pb-6">
                <SearchForm className="mb-3" onDone={() => setMenuOpen(false)} />
                {isMarketplacePage && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2">
                    <CurrencySelector currency={currency} setCurrency={setCurrency} />
                    <LanguageSelector language={language} onChoose={chooseLanguage} />
                  </div>
                )}
                <Link to="/" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Home
                </Link>
                <Link to="/marketplace" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Marketplace
                </Link>
                <Link to="/brands" search={{ brand: undefined }} onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Brands &amp; Makers
                </Link>
                <Link to="/wholesale" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  B2B Wholesale
                </Link>
                <Link
                  to="/verify-origin"
                  onClick={() => setMenuOpen(false)}
                  className={cn(navLinkClass, "flex items-center gap-2 whitespace-normal leading-5")}
                >
                  <ScanLine className="size-4 shrink-0" aria-hidden="true" />
                  Verify Origin &amp; Duty-Free QR Scan
                </Link>
                <Link to="/about" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  About
                </Link>
                <Link
                  to="/help"
                  hash="contact"
                  onClick={() => setMenuOpen(false)}
                  className={navLinkClass}
                >
                  Contact
                </Link>
                <div className="my-2 border-t border-border" />
                {categories.map((category) => (
                  <Link
                    key={category.id}
                    to="/marketplace"
                    search={{ cat: [category.id] }}
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    {category.name}
                  </Link>
                ))}
                <Link
                  to="/marketplace"
                  search={{ tab: "best" }}
                  onClick={() => setMenuOpen(false)}
                  className={navLinkClass}
                >
                  Collections
                </Link>
                <Link to="/orders" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Track Order
                </Link>
                <Link to="/help" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Help
                </Link>
                <Link to={accountPath} onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Account
                </Link>
              </div>
            </SheetContent>
          </Sheet>

          <Link
            to="/"
            aria-label="ORIGIN home"
            className="shrink-0 rounded focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            <Logo compact />
          </Link>

          <nav
            aria-label="Main"
            className={cn(
              "hidden min-w-0 flex-1 items-center justify-center gap-0.5",
              isMarketplacePage ? "2xl:flex" : "xl:flex",
            )}
          >
            <Link to="/" className={cn(navLinkClass, pathname === "/" && "text-primary")}>
              Home
            </Link>
            <Link to="/marketplace" className={cn(navLinkClass, marketplaceActive && "text-primary")}>
              Marketplace
            </Link>
            <Link to="/brands" search={{ brand: undefined }} className={navLinkClass}>
              Brands &amp; Makers
            </Link>
            <Link to="/wholesale" className={navLinkClass}>
              B2B Wholesale
            </Link>
            <Link
              to="/verify-origin"
              className={cn(navLinkClass, "inline-flex items-center gap-1.5")}
            >
              <ScanLine className="size-4 shrink-0" aria-hidden="true" />
              Verify Origin &amp; Duty-Free QR Scan
            </Link>
            <Link to="/about" className={navLinkClass}>
              About
            </Link>
            <Link to="/help" hash="contact" className={navLinkClass}>
              Contact
            </Link>
          </nav>

          <SearchForm
            className={cn(
              "hidden w-full min-w-0 md:block",
              isMarketplacePage ? "max-w-none flex-1 xl:max-w-72" : "ml-auto max-w-55 lg:ml-0",
            )}
          />

          {isMarketplacePage && (
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              <CurrencySelector currency={currency} setCurrency={setCurrency} />
              <LanguageSelector language={language} onChoose={chooseLanguage} />
            </div>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0">
            <Link
              to={accountPath}
              aria-label="Account"
              className="hidden size-9 items-center justify-center rounded-full hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:flex"
            >
              <User className="size-4.5" aria-hidden="true" />
            </Link>
            <Link
              to="/wishlist"
              aria-label={`Wishlist, ${wishlist.length} ${wishlist.length === 1 ? "item" : "items"}`}
              className="relative flex size-9 items-center justify-center rounded-full hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <Heart className="size-4.5" aria-hidden="true" />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">
                  {wishlist.length}
                </span>
              )}
            </Link>
            <Sheet open={cartOpen} onOpenChange={setCartOpen}>
              <SheetTrigger
                aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
                className="relative flex size-9 cursor-pointer items-center justify-center rounded-full hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <ShoppingCart className="size-4.5" aria-hidden="true" />
                <span className="absolute -top-0.5 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">
                  {cartCount}
                </span>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="flex w-[min(92vw,420px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
              >
                <SheetHeader className="border-b border-border px-5 py-5 pr-12 text-left">
                  <SheetTitle className="font-display text-2xl">Your bag</SheetTitle>
                  <SheetDescription>
                    {cartCount} {cartCount === 1 ? "item" : "items"} · Demo cart, stored in memory
                  </SheetDescription>
                </SheetHeader>
                {cartLines.length ? (
                  <>
                    <ul className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                      {cartLines.map(({ product, qty }) => (
                        <li key={product.id} className="flex gap-3">
                          <Link
                            to="/products/$productId"
                            params={{ productId: product.id }}
                            onClick={() => setCartOpen(false)}
                            className="size-20 shrink-0 overflow-hidden rounded-md bg-muted"
                          >
                            <img
                              src={product.image}
                              alt={product.name}
                              width={160}
                              height={160}
                              className="size-full object-cover"
                            />
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <Link
                              to="/products/$productId"
                              params={{ productId: product.id }}
                              onClick={() => setCartOpen(false)}
                              className="line-clamp-2 text-sm leading-5 font-semibold hover:text-primary"
                            >
                              {product.name}
                            </Link>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatPrice(product.priceUsd, currency)} each
                            </p>
                            <div className="mt-auto flex items-center justify-between pt-2">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Decrease quantity of ${product.name}`}
                                  onClick={() => setQuantity(product.id, qty - 1)}
                                  className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                                >
                                  <Minus className="size-3.5" aria-hidden="true" />
                                </button>
                                <span className="min-w-4 text-center text-sm">{qty}</span>
                                <button
                                  type="button"
                                  aria-label={`Increase quantity of ${product.name}`}
                                  onClick={() => setQuantity(product.id, qty + 1)}
                                  className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                                >
                                  <Plus className="size-3.5" aria-hidden="true" />
                                </button>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${product.name} from cart`}
                                onClick={() => setQuantity(product.id, 0)}
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="space-y-4 border-t border-border px-5 py-5">
                      <p className="flex justify-between text-sm">
                        <span>Subtotal</span>
                        <span className="font-semibold">{formatPrice(cartSubtotal, currency)}</span>
                      </p>
                      <p className="text-xs leading-5 text-muted-foreground">
                        Shipping and taxes are not calculated. Checkout is not available in this
                        demo.
                      </p>
                      <Link
                        to="/cart"
                        onClick={() => setCartOpen(false)}
                        className={cn(
                          buttonVariants({ variant: "default" }),
                          "h-11 w-full rounded-full",
                        )}
                      >
                        View cart
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                    <ShoppingCart className="size-8 text-muted-foreground" aria-hidden="true" />
                    <p className="mt-3 font-semibold">Your bag is waiting for something special.</p>
                    <Link
                      to="/marketplace"
                      onClick={() => setCartOpen(false)}
                      className={cn(
                        buttonVariants({ variant: "default" }),
                        "mt-5 h-10 rounded-full px-5",
                      )}
                    >
                      Explore the marketplace
                    </Link>
                  </div>
                )}
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
      {isMarketplacePage && (
        <div className="container-page max-w-none pb-3 md:hidden">
          <SearchForm id="marketplace-search-mobile" />
        </div>
      )}
    </header>
  );
}
