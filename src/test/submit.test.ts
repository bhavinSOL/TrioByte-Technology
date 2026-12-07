// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../../api/submit";

const contact = { name: "Applicant", email: "person@example.com", company: "", message: "Please contact me." };
const application = { fullName: "Applicant", email: "person@example.com", phone: "+91 9081002233", position: "Web Development Intern", college: "College", graduationYear: "2026", portfolio: "", coverLetter: "I would like to apply." };
const resume = { name: "resume.pdf", type: "application/pdf", base64: Buffer.from("%PDF-1.7\nresume").toString("base64") };
const json = (body: unknown, ok = true) => ({ ok, json: async () => body });
async function submit(body: unknown, method = "POST", host = "example.com") {
  let status = 200;
  let payload: unknown;
  const response = { setHeader: vi.fn(), status(code: number) { status = code; return this; }, json(value: unknown) { payload = value; } };
  await handler({ method, headers: { "content-type": "application/json", host }, body }, response);
  return { status, payload };
}
const envelope = (kind = "contact") => ({ kind, captchaToken: "token", website: "", data: kind === "contact" ? contact : application, ...(kind === "application" ? { resume } : {}) });
let provider: ReturnType<typeof vi.fn>;
beforeEach(() => {
  for (const key of ["TURNSTILE_SECRET_KEY", "EMAILJS_SERVICE_ID", "EMAILJS_TEMPLATE_ID", "EMAILJS_PUBLIC_KEY", "EMAILJS_PRIVATE_KEY", "GOOGLE_SHEET_SECRET"]) vi.stubEnv(key, "test-secret");
  vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "example.com");
  vi.stubEnv("GOOGLE_SHEET_URL", "https://script.google.com/test");
  provider = vi.fn().mockResolvedValue(json({ success: true, hostname: "example.com", action: "contact" }));
  vi.stubGlobal("fetch", provider);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
describe("protected submissions", () => {
  function localTestMode() {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("TURNSTILE_LOCAL_TEST_MODE", "true");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
  }
  it("accepts Cloudflare's documented test response only in explicit local mode", async () => {
    localTestMode();
    provider.mockResolvedValueOnce(json({ success: true, hostname: "example.com" }));
    expect((await submit(envelope(), "POST", "localhost:8080")).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(2);
  });
  it.each(["production", "test"])("rejects test secrets in %s mode", async mode => {
    localTestMode(); vi.stubEnv("NODE_ENV", mode);
    expect((await submit(envelope(), "POST", "localhost:8080")).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  it("rejects test secrets on a public hostname", async () => {
    localTestMode();
    expect((await submit(envelope())).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  it("requires explicit opt-in for local test secrets", async () => {
    localTestMode(); vi.stubEnv("TURNSTILE_LOCAL_TEST_MODE", "false");
    expect((await submit(envelope(), "POST", "localhost:8080")).status).toBe(503);
    expect(provider).not.toHaveBeenCalled();
  });
  it("still rejects unsuccessful test verification", async () => {
    localTestMode(); provider.mockResolvedValueOnce(json({ success: false, hostname: "example.com" }));
    expect((await submit(envelope(), "POST", "localhost:8080")).status).toBe(403);
    expect(provider).toHaveBeenCalledTimes(1);
  });
  it("rejects unsupported methods without calling providers", async () => { expect((await submit({}, "GET")).status).toBe(405); expect(provider).not.toHaveBeenCalled(); });
  it.each([{ ...envelope(), captchaToken: "" }, { ...envelope(), website: "bot" }, { ...envelope(), data: { ...contact, name: "   " } }])("rejects invalid input before side effects", async body => { expect((await submit(body)).status).toBe(400); expect(provider).not.toHaveBeenCalled(); });
  it.each([{ success: false }, { success: true, hostname: "attacker.com", action: "contact" }, { success: true, hostname: "example.com", action: "application" }])("rejects invalid verification", async result => { provider.mockResolvedValueOnce(json(result)); expect((await submit(envelope())).status).toBe(403); expect(provider).toHaveBeenCalledTimes(1); });
  it("fails closed when secrets are missing", async () => { vi.stubEnv("TURNSTILE_SECRET_KEY", ""); expect((await submit(envelope())).status).toBe(503); expect(provider).not.toHaveBeenCalled(); });
  it("requires a real resume signature", async () => { const body = { ...envelope("application"), resume: { ...resume, base64: Buffer.from("fake").toString("base64") } }; expect((await submit(body)).status).toBe(400); expect(provider).not.toHaveBeenCalled(); });
  it("sends contact only after verification", async () => { expect((await submit(envelope())).status).toBe(200); expect(provider).toHaveBeenCalledTimes(2); expect(provider.mock.calls[0][0]).toContain("siteverify"); expect(provider.mock.calls[1][0]).toContain("emailjs"); });
  it("reports email failure for contact", async () => { provider.mockResolvedValueOnce(json({ success: true, hostname: "example.com", action: "contact" })).mockResolvedValueOnce(json({}, false)); expect((await submit(envelope())).status).toBe(502); });
  it("does not report success or send email on failed application storage", async () => { provider.mockResolvedValueOnce(json({ success: true, hostname: "example.com", action: "application" })).mockResolvedValueOnce(json({ success: false })); expect((await submit(envelope("application"))).status).toBe(502); expect(provider).toHaveBeenCalledTimes(2); });
  it("keeps a stored application successful if email fails", async () => { provider.mockResolvedValueOnce(json({ success: true, hostname: "example.com", action: "application" })).mockResolvedValueOnce(json({ success: true })).mockResolvedValueOnce(json({}, false)); expect((await submit(envelope("application"))).status).toBe(200); expect(provider).toHaveBeenCalledTimes(3); });
  it("fails safely on a verification outage", async () => { provider.mockRejectedValueOnce(new Error("timeout")); expect((await submit(envelope())).status).toBe(502); expect(provider).toHaveBeenCalledTimes(1); });
});
