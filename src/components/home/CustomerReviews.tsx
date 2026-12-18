import { Link } from "@tanstack/react-router";
import { ArrowRight, MessageSquareText, PackageCheck, ShieldCheck } from "lucide-react";

const reviewPrinciples = [
  {
    icon: PackageCheck,
    title: "Purchase-backed feedback",
    description: "Customer reviews will appear when order records are connected.",
  },
  {
    icon: ShieldCheck,
    title: "Verified when supported",
    description: "A verified-purchase label requires a matching, completed order.",
  },
  {
    icon: MessageSquareText,
    title: "Real customer voices",
    description: "We don't invent testimonials, ratings or customer identities.",
  },
];

export function CustomerReviews() {
  return (
    <section
      id="customer-reviews"
      aria-labelledby="customer-reviews-title"
      className="scroll-mt-32 rounded-xl border border-border bg-card p-5 shadow-card sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
            From our community
          </p>
          <h2
            id="customer-reviews-title"
            className="mt-1 font-display text-2xl font-semibold sm:text-[28px]"
          >
            Customer Reviews
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Purchase-backed feedback will appear here when customer order records are connected.
          </p>
        </div>
        <Link
          to="/"
          hash="customer-review-list"
          className="inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          View All Reviews <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <ul id="customer-review-list" className="mt-5 grid scroll-mt-32 gap-3 md:grid-cols-3">
        {reviewPrinciples.map(({ icon: Icon, title, description }) => (
          <li
            key={title}
            className="flex min-h-32 items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-soft text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-display text-lg font-semibold">{title}</span>
              <span className="mt-1 block text-sm leading-5 text-muted-foreground">
                {description}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Review cards will be added when genuine order-backed feedback becomes available.
      </p>
    </section>
  );
}
