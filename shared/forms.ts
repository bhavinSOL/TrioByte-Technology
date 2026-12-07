import { z } from "zod";

export const positionOptions = ["AI / ML Intern", "Web Development Intern", "Full Stack Development Intern", "Python API Development Intern", "DevOps Intern"] as const;
export const MAX_RESUME_BYTES = 2 * 1024 * 1024;
const text = (max: number) => z.string().trim().min(1, "This field is required.").max(max);
const email = z.string().trim().email("Enter a valid email address.").max(254);
export const contactSchema = z.object({ name: text(120), email, company: z.string().trim().max(160), message: text(5000) });
export const applicationSchema = z.object({
  fullName: text(120), email,
  phone: z.string().trim().regex(/^\+?[\d ()-]{7,25}$/, "Enter a valid phone number.").refine(v => v.replace(/\D/g, "").length >= 7, "Enter a valid phone number."),
  position: z.enum(positionOptions), college: text(200),
  graduationYear: z.string().regex(/^\d{4}$/, "Enter a four-digit graduation year.").refine(v => +v >= 1950 && +v <= new Date().getFullYear() + 10, "Enter a valid graduation year."),
  portfolio: z.union([z.literal(""), z.string().trim().url().max(500).refine(v => /^https?:\/\//i.test(v), "Use an http or https URL.")]),
  coverLetter: text(5000),
});
