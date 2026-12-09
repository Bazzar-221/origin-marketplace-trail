import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { z } from "zod";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";

const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .max(255)
  .email("Enter a valid email address.");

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
      className="rounded-xl bg-primary px-5 py-6 text-primary-foreground sm:px-8"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,460px)] md:items-center">
        <div>
          <h2 id="newsletter-title" className="flex items-center gap-2 text-2xl font-semibold">
            <Send className="size-5 text-gold" aria-hidden="true" />
            Join Our Journey
          </h2>
          <p className="mt-1 text-sm text-primary-foreground/80">
            Get the latest products, maker stories and offers.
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
              aria-invalid={error ? true : undefined}
              aria-describedby="newsletter-message"
              className="h-11 min-w-0 flex-1 rounded-md border border-transparent bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-hidden"
            />
            <Button type="submit" variant="gold" className="h-11 px-5">
              Subscribe
            </Button>
          </div>
          <p id="newsletter-message" role="status" className="mt-2 min-h-5 text-sm">
            {error && <span className="font-medium text-gold">{error}</span>}
            {done && (
              <span>Thank you — you're on the list. (Demo: sign-ups aren't saved yet.)</span>
            )}
          </p>
        </form>
      </div>
    </section>
  );
}

const footerLinkClass = "text-sm text-primary-foreground/75 hover:text-gold";

export function SiteFooter() {
  return (
    <footer className="mt-12">
      <div className="container-page">
        <Newsletter />
      </div>
      <div className="mt-8 bg-forest-deep text-primary-foreground">
        <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.1fr]">
          <div>
            <Logo inverted />
            <p className="mt-4 max-w-xs text-sm text-primary-foreground/75">
              An independent Ethiopian marketplace connecting buyers worldwide with verified makers,
              brands and ETTE — our institutional partner.
            </p>
          </div>
          <nav aria-label="Marketplace" className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-gold">Marketplace</h3>
            <Link to="/marketplace" className={footerLinkClass}>
              Explore Marketplace
            </Link>
            <Link to="/maker-stories" className={footerLinkClass}>
              Maker Stories
            </Link>
            <Link to="/verify-origin" className={footerLinkClass}>
              Verify Origin
            </Link>
            <Link to="/qr-scan" className={footerLinkClass}>
              Duty-Free QR Scan
            </Link>
          </nav>
          <nav aria-label="For business" className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-gold">For Business</h3>
            <Link to="/sell" className={footerLinkClass}>
              Sell on ORIGIN
            </Link>
            <Link to="/wholesale" className={footerLinkClass}>
              Wholesale
            </Link>
          </nav>
          <nav aria-label="Company" className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-gold">Company</h3>
            <Link to="/about" className={footerLinkClass}>
              About ORIGIN
            </Link>
            <Link to="/help" className={footerLinkClass}>
              Shipping and Returns
            </Link>
            <Link to="/help" hash="contact" className={footerLinkClass}>
              Contact
            </Link>
          </nav>
          <div className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-gold">Contact &amp; Social</h3>
            <p className="text-sm text-primary-foreground/75">Addis Ababa, Ethiopia</p>
            <p className="text-sm text-primary-foreground/75">
              Our social channels will be linked here at launch.
            </p>
          </div>
        </div>
        <div className="border-t border-primary-foreground/15">
          <div className="container-page flex flex-col gap-1 py-4 text-xs text-primary-foreground/65 sm:flex-row sm:justify-between">
            <p>© 2026 ORIGIN — Direct from Source.</p>
            <p>
              Demo catalogue: merchants, ratings, certifications and shipping estimates are
              illustrative.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
