import { ChevronRight, Home, PlaneTakeoff, Search, ShoppingBag, Warehouse } from "lucide-react";

const steps = [
  {
    icon: Search,
    title: "Discover Ethiopian Products",
    note: "Browse verified makers across every category.",
  },
  {
    icon: ShoppingBag,
    title: "Buy from Multiple Verified Makers",
    note: "One basket, many merchants, one payment.",
  },
  {
    icon: Warehouse,
    title: "Consolidation Hub",
    note: "Orders are gathered and checked in Addis Ababa.",
  },
  {
    icon: PlaneTakeoff,
    title: "Export Dispatch",
    note: "Packed as one shipment with export paperwork.",
  },
  { icon: Home, title: "International Delivery", note: "One parcel arrives at your door." },
];

export function ExportFlow() {
  return (
    <section
      aria-labelledby="export-title"
      className="rounded-xl bg-forest-deep px-5 py-8 text-primary-foreground sm:px-8 lg:py-10"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
          The ORIGIN advantage
        </p>
        <h2 id="export-title" className="mt-1 text-3xl font-semibold tracking-tight">
          Many makers, one export shipment
        </h2>
        <p className="mt-3 text-[15px] leading-6 text-primary-foreground/85">
          Buying from several small Ethiopian producers usually means several shipments, several
          customs forms and several delivery fees. ORIGIN is designed to combine them into a single
          coordinated export order.
        </p>
      </div>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-2">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className="relative flex gap-3 lg:flex-col lg:items-center lg:px-3 lg:text-center"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-gold/70 bg-primary text-gold">
              <s.icon className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] leading-5 font-semibold">
                <span className="text-gold">{i + 1}. </span>
                {s.title}
              </h3>
              <p className="mt-1 text-[13px] leading-5 text-primary-foreground/75">{s.note}</p>
            </div>
            {i < steps.length - 1 && (
              <ChevronRight
                className="absolute top-4 -right-3 hidden size-6 text-gold lg:block"
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-primary-foreground/65">
        Illustrative service flow. Consolidation and carrier partners are not yet live in this demo.
      </p>
    </section>
  );
}
