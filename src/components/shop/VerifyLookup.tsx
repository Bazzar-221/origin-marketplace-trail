import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert } from "lucide-react";

import { VerificationResult } from "@/components/shop/VerificationResult";
import { Button } from "@/components/ui/button";
import { findProductByCode, products, type Product } from "@/data/catalog";
import { normalizeVerificationCode } from "@/lib/verification";

type Result =
  { status: "found"; product: Product; code: string } | { status: "missing"; code: string };

const sampleCodes = products.slice(0, 3).map((p) => p.verifyCode);

/** Manual code check. `scanned` lets the QR camera push a code in. */
export function VerifyLookup({ scanned }: { scanned?: string }) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  function check(raw: string) {
    const trimmed = raw.trim();
    const value = normalizeVerificationCode(trimmed);
    if (!value) {
      if (!trimmed) {
        setError("Enter the code printed under the QR label.");
      } else if (/^https?:\/\//i.test(trimmed)) {
        setError(
          "This QR contains a URL, which ORIGIN did not open. Enter the product code instead.",
        );
      } else if (trimmed.length > 64) {
        setError("That code is too long.");
      } else if (trimmed) {
        setError("Use letters, numbers, and hyphens only.");
      }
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
          <VerificationResult product={result.product} code={result.code} />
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
