import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  FileCheck2,
  MapPinned,
  PackageCheck,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

import { QrCamera } from "@/components/shop/QrCamera";
import { VerifyLookup } from "@/components/shop/VerifyLookup";
import { DemoNote } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { makers } from "@/data/catalog";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/verify-origin")({
  head: () =>
    pageMeta(
      "Verify Origin",
      "Check an ORIGIN verification code and learn how merchants and product origin are verified.",
    ),
  component: VerifyOrigin,
});

const coverage = [
  {
    icon: BadgeCheck,
    title: "Merchant identity",
    text: "See the merchant name and type provided with a product listing. Review status is not connected to this demo.",
  },
  {
    icon: MapPinned,
    title: "Stated origin",
    text: "Review country and location details when they are present in the product record. Missing details stay clearly marked.",
  },
  {
    icon: ShieldCheck,
    title: "Product identity",
    text: "Match an ORIGIN product code against a catalogue record without treating a code as proof of authenticity.",
  },
  {
    icon: PackageCheck,
    title: "Quality & inspection",
    text: "Inspection reports appear only when an actual report is attached to an authoritative record.",
  },
  {
    icon: FileCheck2,
    title: "Certificates & export records",
    text: "Certificate issuers, dates, status and documents require reviewed source records; sample catalogue tags are not certificates.",
  },
];

function VerifyOrigin() {
  const [scanned, setScanned] = useState<string | undefined>();

  return (
    <div className="container-page flex flex-col gap-8 py-6 sm:gap-10 sm:py-8">
      <section className="overflow-hidden rounded-2xl bg-forest-deep px-5 py-7 text-primary-foreground shadow-card sm:px-8 sm:py-10 lg:px-12 lg:py-12">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
          Trust &amp; traceability
        </p>
        <h1 className="mt-3 max-w-3xl font-display text-3xl leading-tight font-semibold sm:text-4xl lg:text-5xl">
          Know What You&apos;re Buying. Know Where It Comes From.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-primary-foreground/85 sm:text-base">
          Discover the people, places, craftsmanship, and origin details recorded for Ethiopian
          products. A code match alone is not a verification decision.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href="#qr-scanner"
            className={cn(buttonVariants({ variant: "gold" }), "h-11 rounded-full px-5")}
          >
            <ScanLine aria-hidden="true" />
            Scan Product QR
          </a>
          <a
            href="#manual-verification"
            className={cn(buttonVariants({ variant: "outlineGold" }), "h-11 rounded-full px-5")}
          >
            Enter Verification Code
          </a>
        </div>
      </section>

      <section id="verification-methods" aria-labelledby="verification-methods-title">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
            Look up a record
          </p>
          <h2
            id="verification-methods-title"
            className="mt-1 font-display text-2xl font-semibold sm:text-3xl"
          >
            Verify a Product
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Scan the QR code or enter its printed identifier. External QR links are never opened.
          </p>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section
            id="qr-scanner"
            aria-labelledby="qr-scanner-title"
            className="scroll-mt-32 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5"
          >
            <h3 id="qr-scanner-title" className="font-sans text-lg font-semibold">
              Scan a product QR
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your camera is requested only when you choose Start camera.
            </p>
            <div className="mt-4">
              <QrCamera onDetected={setScanned} />
            </div>
          </section>
          <section
            id="manual-verification"
            aria-labelledby="manual-verification-title"
            className="scroll-mt-32 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5"
          >
            <h3 id="manual-verification-title" className="font-sans text-lg font-semibold">
              Enter a verification code
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Use the code printed on the product label.
            </p>
            <div className="mt-4">
              <VerifyLookup {...(scanned ? { scanned } : {})} />
            </div>
          </section>
        </div>
        <div className="mt-4">
          <DemoNote>
            This experience currently checks demonstration catalogue records only. Merchant review
            decisions, official certificates, inspection reports, and shipment events are not
            connected.
          </DemoNote>
        </div>
      </section>

      <section aria-labelledby="coverage-title">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">What we show</p>
        <h2 id="coverage-title" className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
          What Does ORIGIN Verification Cover?
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {coverage.map((item) => (
            <li
              key={item.title}
              className="rounded-xl border border-border bg-card p-4 shadow-card"
            >
              <item.icon className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">{item.title}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-lg border border-border bg-background px-4 py-3 text-sm leading-6 text-muted-foreground">
          Verification can confirm only the specific information and documents shown in an
          authoritative record. It does not by itself guarantee every product attribute or
          destination-country regulatory approval.
        </p>
      </section>

      <section aria-labelledby="makers-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
              People &amp; place
            </p>
            <h2 id="makers-title" className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
              Meet Ethiopian Makers
            </h2>
          </div>
          <Link to="/maker-stories" className="text-sm font-semibold text-primary hover:underline">
            Explore all stories
          </Link>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Maker profiles in this demonstration are illustrative stories, not evidence linked to a
          specific product unless the product record explicitly identifies that maker.
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {makers.map((maker) => (
            <li
              key={maker.slug}
              className="overflow-hidden rounded-xl border border-border bg-card shadow-card"
            >
              <img
                src={maker.image}
                alt={`${maker.name} at work`}
                width={900}
                height={675}
                loading="lazy"
                className="aspect-4/3 w-full object-cover"
              />
              <div className="p-4">
                <p className="text-xs font-semibold tracking-wide text-gold uppercase">
                  {maker.craft}
                </p>
                <h3 className="mt-1 font-semibold">{maker.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{maker.location}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{maker.summary}</p>
                <Link
                  to="/maker-stories"
                  hash={maker.slug}
                  className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline"
                >
                  Read maker story
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
