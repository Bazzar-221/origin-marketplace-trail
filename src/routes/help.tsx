import { createFileRoute } from "@tanstack/react-router";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/help")({
  head: () =>
    pageMeta(
      "Help, Shipping and Returns",
      "Answers about shipping, returns, verification and contacting the ORIGIN team.",
    ),
  component: Help,
});

const faqs = [
  {
    q: "Where does ORIGIN ship?",
    a: "ORIGIN is being built to ship worldwide from Addis Ababa, with same-day delivery for local orders. Delivery estimates on product cards are illustrative until carrier partners are confirmed.",
  },
  {
    q: "How do returns work?",
    a: "The returns policy will be published before the first live orders. It will cover damaged items, wrong items and change-of-mind returns.",
  },
  {
    q: "What does a verification badge mean?",
    a: "It shows the merchant type: ETTE partner, verified artisan, or brand / manufacturer. You can check any product code on the Verify Origin page.",
  },
  {
    q: "Is ORIGIN part of ETTE?",
    a: "No. ORIGIN is an independent marketplace. The Ethiopian Tourist Trading Enterprise (ETTE) is an institutional partner and one of the sellers on the platform.",
  },
  {
    q: "Which currencies can I pay in?",
    a: "Prices can be viewed in USD, EUR and GBP using sample exchange rates. Payments are not connected yet.",
  },
];

function Help() {
  return (
    <PageShell
      eyebrow="Support"
      title="Help, Shipping and Returns"
      intro="Quick answers to the most common questions."
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Accordion
          type="single"
          collapsible
          className="rounded-xl border border-border bg-card px-5 shadow-card"
        >
          {faqs.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger className="text-left text-base font-semibold">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-sm leading-6 text-muted-foreground">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <section
          id="contact"
          className="scroll-mt-32 self-start rounded-xl border border-border bg-card p-5 shadow-card"
        >
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="mt-2 text-sm text-muted-foreground">ORIGIN — Addis Ababa, Ethiopia.</p>
          <div className="mt-4">
            <DemoNote>
              a support email, phone number and social channels will be listed here before launch.
            </DemoNote>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
