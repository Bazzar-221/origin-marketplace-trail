import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { DemoNote, PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { pageMeta } from "@/lib/seo";
import { contactMessageSchema } from "@/lib/contact-message";
import { submitContactMessage } from "@/lib/contact.server";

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
          <ContactForm />
        </section>
      </div>
      <section
        id="policy-status"
        className="mt-8 scroll-mt-32 rounded-xl border border-border bg-card p-5 shadow-card"
      >
        <h2 className="text-xl font-semibold">Policy status</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Privacy, terms, cookie and payment policies have not been published yet. They will be
          available before any live checkout or account-based service. Payments and newsletter
          storage are not connected in this demo.
        </p>
        <div className="mt-4">
          <DemoNote>
            policy links currently lead to this status notice, not final legal terms.
          </DemoNote>
        </div>
      </section>
    </PageShell>
  );
}

type ContactField = "fullName" | "email" | "subject" | "message";

function ContactForm() {
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ContactField, string>>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;

    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const result = contactMessageSchema.safeParse(values);
    if (!result.success) {
      const errors: Partial<Record<ContactField, string>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (
          (field === "fullName" || field === "email" || field === "subject" || field === "message") &&
          !errors[field]
        ) {
          errors[field] = issue.message;
        }
      }
      setFieldErrors(errors);
      setSubmitError("");
      setSuccess(false);
      return;
    }

    setFieldErrors({});
    setSubmitError("");
    setSuccess(false);
    setSending(true);
    try {
      await submitContactMessage({ data: result.data });
      setSuccess(true);
      form.reset();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "We could not send your message right now. Please try again shortly.",
      );
    } finally {
      setSending(false);
    }
  }

  const clearFieldError = (field: ContactField) => {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setSuccess(false);
  };

  return (
    <div className="mt-6 border-t border-border pt-5">
      <h3 className="text-lg font-semibold">Contact Us</h3>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Send an inquiry to our team. All fields are required.
      </p>
      <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label htmlFor="contact-full-name" className="mb-1.5 block text-sm font-medium">
            Full Name <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <input
            id="contact-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? "contact-full-name-error" : undefined}
            onChange={() => clearFieldError("fullName")}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
          />
          {fieldErrors.fullName && <p id="contact-full-name-error" className="mt-1 text-xs text-destructive">{fieldErrors.fullName}</p>}
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium">
            Email Address <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
            onChange={() => clearFieldError("email")}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
          />
          {fieldErrors.email && <p id="contact-email-error" className="mt-1 text-xs text-destructive">{fieldErrors.email}</p>}
        </div>
        <div>
          <label htmlFor="contact-subject" className="mb-1.5 block text-sm font-medium">
            Subject <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            required
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.subject)}
            aria-describedby={fieldErrors.subject ? "contact-subject-error" : undefined}
            onChange={() => clearFieldError("subject")}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
          />
          {fieldErrors.subject && <p id="contact-subject-error" className="mt-1 text-xs text-destructive">{fieldErrors.subject}</p>}
        </div>
        <div>
          <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium">
            Message <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <textarea
            id="contact-message"
            name="message"
            required
            maxLength={5000}
            rows={5}
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={fieldErrors.message ? "contact-message-error" : undefined}
            onChange={() => clearFieldError("message")}
            className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
          />
          {fieldErrors.message && <p id="contact-message-error" className="mt-1 text-xs text-destructive">{fieldErrors.message}</p>}
        </div>
        {submitError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{submitError}</p>}
        {success && <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">Your message has been sent. Thank you for contacting ORIGIN.</p>}
        <Button type="submit" disabled={sending} className="h-11 w-full rounded-full bg-[#292929] text-white hover:bg-[#202020] sm:w-auto sm:min-w-40">
          {sending ? "Sending…" : "Send Message"}
        </Button>
      </form>
    </div>
  );
}
