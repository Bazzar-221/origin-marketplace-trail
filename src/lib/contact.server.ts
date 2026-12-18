import { createServerFn } from "@tanstack/react-start";

import { contactMessageSchema } from "@/lib/contact-message";

export const submitContactMessage = createServerFn({ method: "POST" })
  .validator(contactMessageSchema)
  .handler(async ({ data }) => {
    const { RESEND_API_KEY, CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL } = process.env;
    if (!RESEND_API_KEY || !CONTACT_FROM_EMAIL || !CONTACT_TO_EMAIL) {
      throw new Error("Contact message delivery is not configured yet. Please try again later.");
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: CONTACT_FROM_EMAIL,
        to: [CONTACT_TO_EMAIL],
        reply_to: data.email,
        subject: `ORIGIN website inquiry: ${data.subject.replace(/[\r\n]+/g, " ")}`,
        text: [
          `Name: ${data.fullName}`,
          `Email: ${data.email}`,
          `Subject: ${data.subject}`,
          "",
          data.message,
        ].join("\n"),
      }),
    });

    if (!response.ok) {
      console.error("Contact email provider rejected a message", response.status);
      throw new Error("We could not send your message right now. Please try again shortly.");
    }

    return { sent: true as const };
  });
