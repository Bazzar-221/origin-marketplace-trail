import { createFileRoute, Link } from "@tanstack/react-router";
import { Boxes, FileCheck2, Handshake, Ship } from "lucide-react";

import wholesaleImg from "@/assets/wholesale.jpg.asset.json";
import { ExportFlow } from "@/components/home/ExportFlow";
import { DemoNote, PageShell } from "@/components/site/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/wholesale")({
  head: () =>
    pageMeta(
      "B2B Wholesale",
      "Source Ethiopian coffee, textiles, leather and handicrafts in volume from multiple verified makers, consolidated into one export order.",
    ),
  component: Wholesale,
});

const benefits = [
  {
    icon: Handshake,
    title: "Direct maker relationships",
    text: "Talk to producers, cooperatives and brands without layers of middlemen.",
  },
  {
    icon: Boxes,
    title: "Mix merchants in one order",
    text: "Combine coffee, textiles and crafts from different makers.",
  },
  {
    icon: FileCheck2,
    title: "Export-ready information",
    text: "Materials, weights, pack sizes and origin details on every listing.",
  },
  {
    icon: Ship,
    title: "Consolidated dispatch",
    text: "One shipment from an Addis Ababa hub instead of many small parcels.",
  },
];

function Wholesale() {
  return (
    <PageShell
      eyebrow="For business buyers"
      title="B2B Wholesale"
      intro="For retailers, cafés, galleries and importers who want to buy Ethiopian products in volume, straight from the people who make them."
    >
      <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
        <img
          src={wholesaleImg.url}
          alt="Baskets, textiles and coffee being packed into export boxes"
          width={900}
          height={675}
          className="aspect-[4/3] w-full rounded-xl object-cover shadow-card"
        />
        <ul className="grid gap-5 sm:grid-cols-2">
          {benefits.map((b) => (
            <li key={b.title}>
              <b.icon className="size-7 text-primary" aria-hidden="true" />
              <h2 className="mt-2 font-sans text-base font-semibold">{b.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-8">
        <ExportFlow />
      </div>
      <div className="mt-6 flex flex-col gap-4">
        <DemoNote>
          wholesale pricing, minimum order quantities and trade accounts are not available yet.
        </DemoNote>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/marketplace"
            className={buttonVariants({ variant: "default", className: "rounded-full" })}
          >
            Browse the catalogue
          </Link>
          <Link
            to="/help"
            hash="contact"
            className={buttonVariants({ variant: "outlineGold", className: "rounded-full" })}
          >
            Contact the team
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
