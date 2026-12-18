import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { QrCamera } from "@/components/shop/QrCamera";
import { VerifyLookup } from "@/components/shop/VerifyLookup";
import { DemoNote, PageShell } from "@/components/site/PageShell";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/qr-scan")({
  head: () =>
    pageMeta(
      "Scan In-Store QR",
      "Scan the QR label on an ORIGIN product in store, or type its code, to see who made it and where it comes from.",
    ),
  component: QrScan,
});

function QrScan() {
  const [scanned, setScanned] = useState<string | undefined>(undefined);

  return (
    <PageShell
      eyebrow="Duty-Free QR Scan"
      title="Scan In-Store QR"
      intro="Shopping in a duty-free or partner store? Scan the QR label on a product, or type the code printed beneath it, to see its maker and origin."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="scan-title"
          className="rounded-xl border border-border bg-card p-5 shadow-card"
        >
          <h2 id="scan-title" className="text-xl font-semibold">
            Scan with your camera
          </h2>
          <div className="mt-4">
            <QrCamera onDetected={setScanned} />
          </div>
        </section>
        <section
          aria-labelledby="manual-title"
          className="rounded-xl border border-border bg-card p-5 shadow-card"
        >
          <h2 id="manual-title" className="text-xl font-semibold">
            Or enter the code
          </h2>
          <div className="mt-4">
            <VerifyLookup {...(scanned ? { scanned } : {})} />
          </div>
        </section>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <DemoNote>
          codes are checked against the demo catalogue only. No certification body or store system
          is connected yet.
        </DemoNote>
        <p className="text-sm text-muted-foreground">
          Want to know what each badge means?{" "}
          <Link to="/verify-origin" className="font-semibold text-primary hover:underline">
            Read how we verify origin
          </Link>
          .
        </p>
      </div>
    </PageShell>
  );
}
