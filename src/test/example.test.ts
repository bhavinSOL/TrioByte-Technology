import { describe, it, expect } from "vitest";
import { applicationSchema, contactSchema } from "../../shared/forms";

describe("form validation", () => {
  it("rejects whitespace-only messages", () => {
    expect(contactSchema.safeParse({ name: "Name", email: "person@example.com", company: "", message: "  " }).success).toBe(false);
  });
  it("trims contact details", () => {
    expect(contactSchema.parse({ name: " Name ", email: " person@example.com ", company: "", message: "Hello" }).name).toBe("Name");
  });
  it("rejects unknown roles and script portfolio URLs", () => {
    const data = { fullName: "Name", email: "person@example.com", phone: "1234567890", college: "College", graduationYear: "2026", coverLetter: "Hello", portfolio: "", position: "Unknown" };
    expect(applicationSchema.safeParse(data).success).toBe(false);
    expect(applicationSchema.safeParse({ ...data, position: "DevOps Intern", portfolio: "javascript:alert(1)" }).success).toBe(false);
  });
});
