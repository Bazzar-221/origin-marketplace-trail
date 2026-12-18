import { Link } from "@tanstack/react-router";
import { BadgeCheck, ClipboardCheck, MapPinned, PackageCheck } from "lucide-react";

import { makers, merchantTypeLabels, type Product } from "@/data/catalog";

export function VerificationResult({ product, code }: { product: Product; code: string }) {
  const maker = makers.find((item) => item.name === product.merchant);

  return (
    <section
      aria-labelledby="verification-result-title"
      className="overflow-hidden rounded-xl border border-gold/50 bg-card shadow-card"
    >
      <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <img
          src={product.image}
          alt={product.name}
          width={900}
          height={675}
          className="aspect-4/3 w-full rounded-lg object-cover"
        />
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-foreground">
            <BadgeCheck className="size-4 text-gold" aria-hidden="true" />
            Demo catalogue match
          </span>
          <h3
            id="verification-result-title"
            className="mt-3 font-display text-2xl leading-tight font-semibold"
          >
            {product.name}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">Code: {code}</p>
          <dl className="mt-4 grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Merchant</dt>
            <dd className="min-w-0 font-medium">{product.merchant}</dd>
            <dt className="text-muted-foreground">Merchant type</dt>
            <dd>{merchantTypeLabels[product.merchantType]}</dd>
            <dt className="text-muted-foreground">Category</dt>
            <dd>{product.category.replaceAll("-", " ")}</dd>
            <dt className="text-muted-foreground">Listed origin</dt>
            <dd>{product.origin}</dd>
          </dl>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 border-t border-border bg-background/70 p-4 sm:grid-cols-3 sm:p-5">
        <div className="rounded-lg border border-border bg-card p-3">
          <MapPinned className="size-5 text-primary" aria-hidden="true" />
          <h4 className="mt-2 text-sm font-semibold">Origin information</h4>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Country is listed as {product.origin}. A specific region or production site is not
            included in this demo record.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <ClipboardCheck className="size-5 text-primary" aria-hidden="true" />
          <h4 className="mt-2 text-sm font-semibold">Certificates</h4>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            No certificate documents, issuers, or certificate numbers are attached. Catalogue tags
            are not proof of certification.
          </p>
          {product.certifications.length > 0 && (
            <p className="mt-2 text-xs font-medium">
              Sample listing tags: {product.certifications.join(", ")}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <PackageCheck className="size-5 text-primary" aria-hidden="true" />
          <h4 className="mt-2 text-sm font-semibold">Inspection &amp; journey</h4>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            No inspection report or timestamped traceability events are connected to this sample.
            Dispatch and delivery are not inferred.
          </p>
        </div>
      </div>

      <p className="border-t border-border px-4 py-3 text-xs leading-5 text-muted-foreground sm:px-5">
        This result confirms only that the code matches a sample catalogue item. It is not an
        official authenticity decision or certificate verification.
      </p>

      <div className="flex flex-wrap gap-2 px-4 pb-4 sm:px-5 sm:pb-5">
        <Link
          to="/products/$productId"
          params={{ productId: product.id }}
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          View Product
        </Link>
        {maker && (
          <Link
            to="/maker-stories"
            hash={maker.slug}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-gold px-4 text-sm font-semibold hover:bg-gold-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            Meet the Maker
          </Link>
        )}
        <Link
          to="/help"
          hash="contact"
          className="inline-flex min-h-10 items-center justify-center rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          Contact Support
        </Link>
      </div>
    </section>
  );
}
