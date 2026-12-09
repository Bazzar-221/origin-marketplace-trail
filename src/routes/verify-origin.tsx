import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, MapPinned, ScrollText } from "lucide-react";

import { VerifyLookup } from "@/components/shop/VerifyLookup";
import { DemoNote, PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/verify-origin")({
  head: () =>
    pageMeta(
      "Verify Origin",
      "Check an ORIGIN verification code and learn how merchants and product origin are verified.",
    ),
  component: VerifyOrigin,
});

const pillars = [
  {
    icon: BadgeCheck,
    title: "Verified merchant",
    text: "Each seller is reviewed before listing: ETTE partner, verified artisan, or registered brand or manufacturer.",
  },
  {
    icon: MapPinned,
    title: "Traceable origin",
    text: "Listings state where a product was made and by whom, down to the workshop, cooperative or washing station.",
  },
  {
    icon: ScrollText,
    title: "Export-ready details",
    text: "Materials, weights and dimensions are recorded so international buyers know what will arrive.",
  },
];

function VerifyOrigin() {
  return (
    <PageShell
      eyebrow="Trust"
      title="Verify Origin"
      intro="Every ORIGIN product carries a code. Enter it to see the maker, the merchant type and where the product comes from."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-border bg-card p-5 shadow-card">
          <h2 className="text-xl font-semibold">Check a code</h2>
          <div className="mt-4">
            <VerifyLookup />
          </div>
          <Link
            to="/qr-scan"
            className={buttonVariants({ variant: "outlineGold", className: "mt-5" })}
          >
            Scan a QR label instead
          </Link>
        </section>
        <section>
          <h2 className="text-xl font-semibold">What verification covers</h2>
          <ul className="mt-4 flex flex-col gap-4">
            {pillars.map((p) => (
              <li key={p.title} className="flex gap-3">
                <p.icon className="size-7 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold">{p.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <DemoNote>
              this describes the intended process. Records shown on this site are sample data, not
              official certificates.
            </DemoNote>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
