import { z } from "zod";

export const contactMessageSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  subject: z.string().trim().min(1, "Enter a subject.").max(160),
  message: z.string().trim().min(1, "Enter a message.").max(5000),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;
