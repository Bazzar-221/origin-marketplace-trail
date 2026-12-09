import { useState, type FormEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Globe, MapPin, Menu, Search, ShoppingCart, User } from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/site/Logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { categories } from "@/data/catalog";
import { currencies, currencySymbols } from "@/lib/currency";
import { useShop, type Language } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

const languages: { id: Language; label: string }[] = [
  { id: "EN", label: "English" },
  { id: "AM", label: "አማርኛ (Amharic)" },
  { id: "FR", label: "Français" },
];

const navLinks = [
  { to: "/maker-stories", label: "Maker Stories" },
  { to: "/qr-scan", label: "Duty-Free QR Scan" },
  { to: "/wholesale", label: "B2B Wholesale" },
  { to: "/verify-origin", label: "Verify Origin" },
] as const;

const navLinkClass =
  "rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:bg-gold-soft focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function SearchForm({ className, onDone }: { className?: string; onDone?: () => void }) {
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
      <label htmlFor={onDone ? "site-search-mobile" : "site-search"} className="sr-only">
        Search products
      </label>
      <input
        id={onDone ? "site-search-mobile" : "site-search"}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        maxLength={80}
        placeholder="Search authentic Ethiopian products…"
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

export function SiteHeader() {
  const { currency, setCurrency, language, setLanguage, cartCount } = useShop();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const marketplaceActive = pathname === "/" || pathname.startsWith("/marketplace");

  function chooseLanguage(id: Language, label: string) {
    setLanguage(id);
    if (id !== "EN") toast.info(`${label} is coming soon — showing English for now.`);
  }

  return (
    <header className="sticky top-0 z-40 bg-background shadow-xs">
      {/* Utility bar */}
      <div className="bg-primary text-primary-foreground">
        <div className="container-page flex h-9 items-center justify-between gap-3 text-[13px]">
          <p className="flex min-w-0 items-center gap-1.5">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Ethiopia<span className="hidden md:inline"> — Addis Ababa &amp; Regional Hubs</span>
            </span>
          </p>

          <div role="group" aria-label="Currency" className="flex shrink-0 items-center">
            {currencies.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-pressed={currency === c}
                onClick={() => setCurrency(c)}
                className={cn(
                  "cursor-pointer px-2.5 py-1 leading-none transition-colors hover:text-gold focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-hidden sm:px-3",
                  i > 0 && "border-l border-primary-foreground/30",
                  currency === c ? "font-semibold text-gold" : "text-primary-foreground/90",
                )}
              >
                {c} {currencySymbols[c]}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Language: ${language}`}
                className="flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-hidden"
              >
                <Globe className="size-4" aria-hidden="true" />
                {language}
                <ChevronDown className="size-3" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {languages.map((l) => (
                  <DropdownMenuItem key={l.id} onSelect={() => chooseLanguage(l.id, l.label)}>
                    {l.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Link
              to="/help"
              className="hidden border-l border-primary-foreground/30 pl-3 hover:text-gold md:inline"
            >
              Help
            </Link>
            <Link to="/orders" className="hidden pl-2 hover:text-gold md:inline">
              Orders
            </Link>
            <Link
              to="/account"
              aria-label="Account"
              className="flex size-8 items-center justify-center rounded-full hover:text-gold focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-hidden"
            >
              <User className="size-[18px]" />
            </Link>
            <Link
              to="/cart"
              aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              className="relative flex size-8 items-center justify-center rounded-full hover:text-gold focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-hidden"
            >
              <ShoppingCart className="size-[18px]" />
              <span className="absolute -top-0.5 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <div className="border-b border-border">
        <div className="container-page flex h-[70px] items-center gap-3 xl:gap-4">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              aria-label="Open menu"
              className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border hover:bg-gold-soft xl:hidden"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] overflow-y-auto">
              <SheetHeader>
                <SheetTitle className="font-display text-primary">ORIGIN</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-4 pb-6">
                <SearchForm className="mb-3" onDone={() => setMenuOpen(false)} />
                <Link to="/marketplace" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Explore Marketplace
                </Link>
                {navLinks.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    {l.label}
                  </Link>
                ))}
                <div className="my-2 border-t border-border" />
                <Link to="/help" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Help
                </Link>
                <Link to="/orders" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                  Orders
                </Link>
                <Link to="/account" onClick={() => setMenuOpen(false)} className={navLinkClass}>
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
            <Logo />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  navLinkClass,
                  "flex cursor-pointer items-center gap-1.5",
                  marketplaceActive && "bg-gold-soft shadow-[inset_0_-2px_0_var(--gold)]",
                )}
              >
                Explore Marketplace
                <ChevronDown className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuItem asChild>
                  <Link to="/marketplace">All products</Link>
                </DropdownMenuItem>
                {categories.map((c) => (
                  <DropdownMenuItem key={c.id} asChild>
                    <Link to="/marketplace" search={{ cat: [c.id] }}>
                      {c.name}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {navLinks.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={navLinkClass}
                activeProps={{ className: "bg-gold-soft shadow-[inset_0_-2px_0_var(--gold)]" }}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <SearchForm className="ml-auto hidden w-full max-w-[250px] min-w-0 sm:block 2xl:max-w-[320px]" />
        </div>
      </div>
    </header>
  );
}
