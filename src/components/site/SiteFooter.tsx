import { lazy, Suspense, useState, type FormEvent, type ChangeEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUp, Send } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { useShop, type Language } from "@/lib/shop-context";

const BackgroundPaths = lazy(() =>
  import("@/components/ui/background-paths").then((module) => ({
    default: module.BackgroundPaths,
  })),
);

const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .max(255, "Use an email address under 256 characters.")
  .email("Enter a valid email address.");

const languages: { id: Language; label: string }[] = [
  { id: "EN", label: "English" },
  { id: "AM", label: "Amharic" },
  { id: "FR", label: "French" },
];

function Newsletter() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setDone(false);
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setError("");
    setDone(true);
    setEmail("");
  }

  return (
    <section
      aria-labelledby="newsletter-title"
      className="rounded-xl bg-[#1C1B19] px-5 py-6 text-[#F5F1E8] sm:px-8"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,460px)] md:items-center">
        <div>
          <h2 id="newsletter-title" className="flex items-center gap-2 text-2xl font-semibold">
            <Send className="size-5 text-[#C9A04A]" aria-hidden="true" />
            Discover Stories, Crafts &amp; Special Offers
          </h2>
          <p className="mt-1 text-sm text-[#B8B3A8]">
            A thoughtful note on Ethiopian makers, new finds and marketplace updates.
          </p>
        </div>
        <form onSubmit={submit} noValidate className="min-w-0">
          <div className="flex gap-2">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              autoComplete="email"
              maxLength={255}
              aria-invalid={error ? true : undefined}
              aria-describedby="newsletter-message"
              className="h-11 min-w-0 flex-1 rounded-md border border-transparent bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-[#C9A04A] focus-visible:outline-hidden"
            />
            <Button
              type="submit"
              variant="gold"
              className="h-11 bg-[#C99B3C] px-5 text-[#1C1B19] hover:bg-[#C99B3C]/90 active:bg-[#C99B3C]/80"
            >
              Subscribe
            </Button>
          </div>
          <p id="newsletter-message" role="status" className="mt-2 min-h-5 text-sm">
            {error && <span className="font-medium text-[#C9A04A]">{error}</span>}
            {done && (
              <span>
                Thanks for your interest. This demo does not save or send newsletter sign-ups.
              </span>
            )}
            {!error && !done && (
              <span className="text-[#B8B3A8]">
                Privacy: your email is not stored or sent from this preview.
              </span>
            )}
          </p>
        </form>
      </div>
    </section>
  );
}

const footerLinkClass =
  "rounded-sm text-sm text-[#B8B3A8] transition-colors hover:text-[#C9A04A] focus-visible:ring-2 focus-visible:ring-[#C9A04A] focus-visible:outline-hidden";

function FooterLanguageSelector() {
  const { language, setLanguage } = useShop();

  function chooseLanguage(event: ChangeEvent<HTMLSelectElement>) {
    const selected = languages.find((item) => item.id === event.currentTarget.value);
    if (!selected) {
      toast.error("Unsupported language selection.");
      return;
    }

    setLanguage(selected.id);
    if (selected.id !== "EN") {
      toast.info(`${selected.label} is coming soon — showing English for now.`);
    }
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-[#B8B3A8]">Language</span>
      <select
        aria-label="Footer language"
        value={language}
        onChange={chooseLanguage}
        className="h-9 rounded-md border border-[#B8B3A8]/25 bg-black px-2 text-[#F5F1E8] hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#C9A04A] focus-visible:outline-hidden"
      >
        {languages.map((item) => (
          <option key={item.id} value={item.id} className="bg-black text-[#F5F1E8]">
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function scrollToTop() {
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
  window.scrollTo({ top: 0, behavior });
}

export function SiteFooter() {
  return (
    <footer id="site-footer" className="relative mt-12 overflow-hidden bg-[#000000] text-[#F5F1E8]">
      <Suspense fallback={null}>
        <BackgroundPaths />
      </Suspense>
      <div className="relative z-10">
        <div className="container-page pt-8">
          <Newsletter />
        </div>
        <div className="container-page grid gap-x-8 gap-y-10 py-10 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.3fr_1fr_1.1fr_1fr]">
          <div>
            <Logo inverted />
            <p className="mt-4 max-w-xs text-sm leading-6 text-[#B8B3A8]">
              An independent Ethiopian marketplace connecting people with the makers and stories
              behind products from Ethiopia.
            </p>
            <p className="mt-5 text-xs leading-5 text-[#B8B3A8]">
              Social profiles will be linked when ORIGIN&apos;s official channels are available.
            </p>
          </div>
          <nav aria-label="Explore ORIGIN" className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[#C9A04A]">Explore ORIGIN</h3>
            <Link to="/" className={footerLinkClass}>
              Home
            </Link>
            <Link to="/marketplace" className={footerLinkClass}>
              Shop by Category
            </Link>
            <Link to="/brands" search={{ brand: undefined }} className={footerLinkClass}>
              Ethiopian Brands
            </Link>
            <Link to="/" hash="gifts-special-collections" className={footerLinkClass}>
              Gifts &amp; Collections
            </Link>
            <Link to="/" hash="today-deals-bestsellers" className={footerLinkClass}>
              Today&apos;s Deals
            </Link>
            <Link to="/wholesale" className={footerLinkClass}>
              B2B Wholesale
            </Link>
            <Link to="/sell" className={footerLinkClass}>
              Sell on ORIGIN
            </Link>
            <Link to="/verify-origin" className={footerLinkClass}>
              Verify Origin
            </Link>
            <Link to="/qr-scan" className={footerLinkClass}>
              Duty-Free QR Scan
            </Link>
          </nav>
          <nav aria-label="Our Community" className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[#C9A04A]">Our Community</h3>
            <Link to="/about" className={footerLinkClass}>
              Our Story
            </Link>
            <Link to="/artisans" className={footerLinkClass}>
              Meet Our Artisans
            </Link>
            <Link to="/artisans" className={footerLinkClass}>
              Support Local
            </Link>
          </nav>
          <nav aria-label="Customer support" className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[#C9A04A]">Customer Support</h3>
            <Link to="/help" hash="contact" className={footerLinkClass}>
              Contact Us
            </Link>
            <Link to="/help" className={footerLinkClass}>
              Help Center
            </Link>
            <Link to="/help" className={footerLinkClass}>
              Shipping Information
            </Link>
            <Link to="/help" className={footerLinkClass}>
              Returns &amp; Refunds
            </Link>
            <Link to="/help" className={footerLinkClass}>
              FAQs
            </Link>
          </nav>
          <div className="flex flex-col gap-2.5">
            <nav aria-label="Policies" className="flex flex-col gap-2.5">
              <h3 className="text-sm font-semibold text-[#C9A04A]">Legal</h3>
              <Link to="/help" hash="policy-status" className={footerLinkClass}>
                Privacy Policy
              </Link>
              <Link to="/help" hash="policy-status" className={footerLinkClass}>
                Terms &amp; Conditions
              </Link>
              <Link to="/help" hash="policy-status" className={footerLinkClass}>
                Cookie Policy
              </Link>
              <Link to="/help" hash="policy-status" className={footerLinkClass}>
                Payment Information
              </Link>
            </nav>
            <p className="mt-4 text-xs leading-5 text-[#B8B3A8]">
              Social links and accepted payment methods are not connected in this demo.
            </p>
            <FooterLanguageSelector />
          </div>
        </div>
        <div className="border-t border-[#B8B3A8]/20">
          <div className="container-page flex flex-col gap-3 py-4 text-xs text-[#B8B3A8] sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 ORIGIN — Direct from Source.</p>
            <p>
              Demo catalogue: merchants, ratings, certifications and shipping estimates are
              illustrative.
            </p>
            <Button
              type="button"
              variant="ghost"
              onClick={scrollToTop}
              className="min-h-9 self-start px-2 text-[#B8B3A8] hover:bg-white/10 hover:text-[#C9A04A] sm:self-auto"
            >
              Back to top <ArrowUp aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
