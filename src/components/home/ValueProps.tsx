import { Gem, Globe, Leaf, Store } from "lucide-react";

const values = [
  { icon: Globe, title: "Global Reach", note: "Ship worldwide" },
  { icon: Store, title: "Trusted Marketplace", note: "ETTE & partners" },
  { icon: Gem, title: "Premium Quality", note: "Authentic products" },
  { icon: Leaf, title: "Support Local Makers", note: "Empower artisans" },
];

export function ValueProps() {
  return (
    <section
      aria-label="Why ORIGIN"
      className="rounded-xl border border-gold/30 bg-gold-soft px-5 py-5 shadow-card"
    >
      <ul className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:divide-x lg:divide-gold/40">
        {values.map((v) => (
          <li key={v.title} className="flex items-center gap-3 lg:justify-center lg:px-4">
            <v.icon className="size-9 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
            <p className="min-w-0 text-[15px] leading-5 font-semibold">
              {v.title}
              <span className="block text-[13px] font-normal text-muted-foreground">{v.note}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
