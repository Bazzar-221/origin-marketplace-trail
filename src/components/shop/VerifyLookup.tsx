import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, CircleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { findProductByCode, merchantTypeLabels, products, type Product } from "@/data/catalog";

type Result =
  { status: "found"; product: Product; code: string } | { status: "missing"; code: string };

const sampleCodes = products.slice(0, 3).map((p) => p.verifyCode);

/** Manual code check. `scanned` lets the QR camera push a code in. */
export function VerifyLookup({ scanned }: { scanned?: string }) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  function check(raw: string) {
    const value = raw.trim().toUpperCase();
    if (!value) {
      setError("Enter the code printed under the QR label.");
      setResult(null);
      return;
    }
    if (value.length > 64) {
      setError("That code is too long.");
      setResult(null);
      return;
    }
    setError("");
    const product = findProductByCode(value);
    setResult(
      product ? { status: "found", product, code: value } : { status: "missing", code: value },
    );
  }

  useEffect(() => {
    if (scanned) {
      setCode(scanned);
      check(scanned);
    }
  }, [scanned]);

  function submit(event: FormEvent) {
    event.preventDefault();
    check(code);
  }

  return (
    <div>
      <form onSubmit={submit} noValidate>
        <label htmlFor="verify-code" className="text-sm font-semibold">
          Verification code
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="verify-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={64}
            placeholder="e.g. ORG-ET-1001"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby="verify-error"
            className="h-11 min-w-0 flex-1 rounded-md border border-input bg-card px-4 text-sm uppercase placeholder:normal-case placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          />
          <Button type="submit" className="h-11 px-5">
            Verify
          </Button>
        </div>
        <p
          id="verify-error"
          role="alert"
          className="mt-1 min-h-5 text-sm font-medium text-destructive"
        >
          {error}
        </p>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Try a demo code:</span>
        {sampleCodes.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCode(c);
              check(c);
            }}
            className="cursor-pointer rounded-full border border-gold/60 bg-gold-soft px-3 py-1 font-mono text-xs hover:bg-gold/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {c}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-5">
        {result?.status === "found" && (
          <div className="flex flex-col gap-4 rounded-xl border border-primary/40 bg-card p-4 shadow-card sm:flex-row">
            <img
              src={result.product.image}
              alt={result.product.name}
              width={900}
              height={675}
              className="aspect-[4/3] w-full rounded-lg object-cover sm:w-44"
            />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                <BadgeCheck className="size-5" aria-hidden="true" />
                Record found for {result.code}
              </p>
              <h3 className="mt-1 font-display text-xl font-semibold">{result.product.name}</h3>
              <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Merchant</dt>
                <dd>{result.product.merchant}</dd>
                <dt className="text-muted-foreground">Merchant type</dt>
                <dd>{merchantTypeLabels[result.product.merchantType]}</dd>
                <dt className="text-muted-foreground">Origin</dt>
                <dd>{result.product.origin}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd>{result.product.badge}</dd>
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                Demo record — not an official certificate.
              </p>
            </div>
          </div>
        )}
        {result?.status === "missing" && (
          <div className="flex gap-3 rounded-xl border border-destructive/40 bg-card p-4">
            <CircleAlert className="size-5 shrink-0 text-destructive" aria-hidden="true" />
            <div>
              <p className="font-semibold">No record found for {result.code}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Check the code and try again. If it still isn't recognised, don't rely on the label
                as proof of origin.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
