import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Captcha } from "../components/Captcha";

afterEach(() => { cleanup(); delete window.turnstile; vi.unstubAllEnvs(); });
describe("verification widget", () => {
  it("fails closed without a configured site key", () => {
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "");
    const onToken = vi.fn();
    const view = render(<Captcha action="contact" onToken={onToken} resetKey={0} />);
    expect(view.getByRole("alert")).toHaveTextContent("temporarily unavailable");
    expect(onToken).toHaveBeenCalledWith("");
  });
  it("clears expired tokens and removes the widget on unmount", async () => {
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "test-key");
    const onToken = vi.fn();
    let options: Record<string, unknown> = {};
    const remove = vi.fn();
    window.turnstile = { render: vi.fn((_container: HTMLElement, config: Record<string, unknown>) => { options = config; return "widget-id"; }), remove };
    const view = render(<Captcha action="application" onToken={onToken} resetKey={0} />);
    await waitFor(() => expect(options.action).toBe("application"));
    act(() => (options.callback as (token: string) => void)("verified-token"));
    expect(onToken).toHaveBeenLastCalledWith("verified-token");
    act(() => (options["expired-callback"] as () => void)());
    expect(onToken).toHaveBeenLastCalledWith("");
    view.unmount();
    expect(remove).toHaveBeenCalledWith("widget-id");
  });
});
