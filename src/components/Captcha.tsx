import { useEffect, useRef, useState } from "react";

type Turnstile = { render(element: HTMLElement, options: Record<string, unknown>): string; remove(id: string): void };
declare global { interface Window { turnstile?: Turnstile } }
let scriptPromise: Promise<void> | undefined;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); scriptPromise = undefined; reject(new Error("Verification unavailable")); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function Captcha({ action, onToken, resetKey }: { action: "contact" | "application"; onToken: (token: string) => void; resetKey: number }) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let disposed = false;
    let widget: string | undefined;
    setError("");
    onToken("");
    const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
    if (!sitekey) { setError("Verification is temporarily unavailable. Please contact info@triobytetechnology.in."); return; }
    loadScript().then(() => {
      if (disposed || !container.current || !window.turnstile) return;
      widget = window.turnstile.render(container.current, { sitekey, action, theme: "dark", size: "flexible", callback: (token: string) => { onToken(token); setError(""); }, "expired-callback": () => onToken(""), "error-callback": () => { onToken(""); setError("Verification could not load. Check your connection and retry."); } });
    }).catch(() => { if (!disposed) setError("Verification could not load. Check your connection and retry."); });
    return () => { disposed = true; if (widget && window.turnstile) window.turnstile.remove(widget); };
  }, [action, onToken, resetKey, retry]);
  return <div><div ref={container} />{error && <p role="alert" className="text-sm text-red-400">{error} <button type="button" className="underline" onClick={() => setRetry(v => v + 1)}>Retry verification</button></p>}</div>;
}
