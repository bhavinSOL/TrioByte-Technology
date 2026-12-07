export async function submitForm(body: unknown) {
  const response = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(55000) });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success !== true) throw new Error(result?.error || "We could not confirm submission. Please try again or contact info@triobytetechnology.in.");
}
