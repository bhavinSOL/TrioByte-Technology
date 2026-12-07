import { z } from "zod";
import { applicationSchema, contactSchema, MAX_RESUME_BYTES } from "../shared/forms";

type Request = { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown };
type Response = { status(code: number): Response; json(body: unknown): void; setHeader(name: string, value: string): void };
const envelope = z.object({ kind: z.enum(["contact", "application"]), captchaToken: z.string().min(1).max(2048), website: z.string().max(0), data: z.unknown(), resume: z.unknown().optional() });
const resumeSchema = z.object({ name: z.string().min(1).max(180).regex(/^[^/\\]+\.(pdf|doc|docx)$/i).refine(v => [...v].every(c => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127)), type: z.enum(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]), base64: z.string().min(4).max(Math.ceil(MAX_RESUME_BYTES / 3) * 4).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/) });

async function post(url: string, body: unknown, timeout = 15000) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error("Upstream request failed");
  return response;
}

export default async function handler(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Method not allowed." }); }
  if (!req.headers["content-type"]?.includes("application/json")) return res.status(415).json({ error: "Send JSON data." });
  try {
    let raw: unknown;
    try { raw = typeof req.body === "string" ? JSON.parse(req.body) : req.body; } catch { return res.status(400).json({ error: "Invalid request." }); }
    if (Buffer.byteLength(JSON.stringify(raw) || "") > 3 * 1024 * 1024) return res.status(413).json({ error: "Upload a resume smaller than 2 MB." });
    const parsed = envelope.safeParse(raw);
    if (!parsed.success) return res.status(400).json({ error: "Complete the form and verification." });
    const { kind, captchaToken, data } = parsed.data;
    const validated = (kind === "contact" ? contactSchema : applicationSchema).safeParse(data);
    if (!validated.success) return res.status(400).json({ error: validated.error.issues[0].message });
    let resume: z.infer<typeof resumeSchema> | undefined;
    if (kind === "application") {
      const upload = resumeSchema.safeParse(parsed.data.resume);
      if (!upload.success) return res.status(400).json({ error: "Upload a valid PDF or Word resume under 2 MB." });
      resume = upload.data;
      const bytes = Buffer.from(resume.base64, "base64");
      const ext = resume.name.split(".").pop()?.toLowerCase();
      const signatures = { pdf: bytes.subarray(0, 5).toString() === "%PDF-", doc: bytes.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1", docx: bytes.subarray(0, 4).toString("hex") === "504b0304" };
      const mime = { pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
      if (!bytes.length || bytes.length > MAX_RESUME_BYTES || !signatures[ext as keyof typeof signatures] || mime[ext as keyof typeof mime] !== resume.type) return res.status(400).json({ error: "Resume format is invalid. Upload a PDF or Word document under 2 MB." });
    }
    const env = process.env;
    const localHost = typeof req.headers.host === "string" && /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.host);
    const testSecret = /^[123]x0+AA$/.test(env.TURNSTILE_SECRET_KEY || "");
    const localTesting = env.NODE_ENV === "development" && env.TURNSTILE_LOCAL_TEST_MODE === "true" && localHost && env.TURNSTILE_SECRET_KEY === "1x0000000000000000000000000000000AA";
    if (testSecret && !localTesting) return res.status(503).json({ error: "Test CAPTCHA credentials are only allowed in local development." });
    const hostnames = env.TURNSTILE_ALLOWED_HOSTNAMES?.split(",").map(v => v.trim()).filter(Boolean);
    const required = [env.TURNSTILE_SECRET_KEY, hostnames?.length, env.EMAILJS_SERVICE_ID, env.EMAILJS_TEMPLATE_ID, env.EMAILJS_PUBLIC_KEY, env.EMAILJS_PRIVATE_KEY];
    if (kind === "application") required.push(env.GOOGLE_SHEET_URL, env.GOOGLE_SHEET_SECRET);
    if (required.some(v => !v)) return res.status(503).json({ error: localTesting ? "Local delivery is not configured. Add the EmailJS credentials (and Google Sheets settings for applications) to .env.development.local, then restart npm run dev." : "Submissions are temporarily unavailable. Please contact info@triobytetechnology.in." });
    const result = z.object({ success: z.boolean(), hostname: z.string().optional(), action: z.string().optional() }).parse(await (await post("https://challenges.cloudflare.com/turnstile/v0/siteverify", { secret: env.TURNSTILE_SECRET_KEY, response: captchaToken })).json());
    // Cloudflare test responses use example.com and omit action. This exception
    // requires development mode, a loopback Host, the explicit flag and test key.
    const validContext = localTesting ? result.hostname === "example.com" && result.action === undefined : hostnames!.includes(result.hostname || "") && result.action === kind;
    if (result.success !== true || !validContext) return res.status(403).json({ error: "Verification expired or failed. Please verify again." });
    const fields = validated.data;
    if (kind === "application") {
      const stored = z.object({ success: z.boolean() }).parse(await (await post(env.GOOGLE_SHEET_URL!, { secret: env.GOOGLE_SHEET_SECRET, ...fields, resumeBase64: resume!.base64, resumeName: resume!.name, resumeType: resume!.type }, 25000)).json());
      if (stored.success !== true) throw new Error("Storage did not confirm success");
    }
    const templateParams = kind === "contact" ? { from_name: (fields as z.infer<typeof contactSchema>).name, from_email: fields.email, company: (fields as z.infer<typeof contactSchema>).company, message: (fields as z.infer<typeof contactSchema>).message, to_name: "TrioByte Team" } : {
      from_name: (fields as z.infer<typeof applicationSchema>).fullName, from_email: fields.email, company: (fields as z.infer<typeof applicationSchema>).college, to_name: "TrioByte Hiring Team",
      message: "Internship application (resume stored in the recruitment sheet):\n" + Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n"),
    };
    try {
      await post("https://api.emailjs.com/api/v1.0/email/send", { service_id: env.EMAILJS_SERVICE_ID, template_id: env.EMAILJS_TEMPLATE_ID, user_id: env.EMAILJS_PUBLIC_KEY, accessToken: env.EMAILJS_PRIVATE_KEY, template_params: templateParams });
    } catch {
      if (kind === "contact") throw new Error("Message delivery failed");
      // The application is durably stored; do not encourage duplicate submissions if only email fails.
      console.error("Application saved; hiring notification delivery failed.");
    }
    return res.status(200).json({ success: true });
  } catch {
    console.error("Form submission failed; inspect provider status without logging applicant data.");
    return res.status(502).json({ error: "We could not confirm submission. Please try again or contact info@triobytetechnology.in." });
  }
}
