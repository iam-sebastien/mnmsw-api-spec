import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("Platform Lab application routes", () => {
  it("shows explicit live unavailability rather than a fabricated healthy state", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/platform/i);
    expect(await screen.findByText(/no live status source is currently reachable/i)).toBeInTheDocument();
  });

  it("does not start private dashboard authentication on the public host", () => {
    window.history.replaceState({}, "", "/ops");
    vi.stubGlobal("fetch", vi.fn());

    render(<App />);

    expect(screen.getByText(/tailscale-only operations host/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("routes editorial pages through the same live React shell", () => {
    const cases = [
      ["/projects", "Systems built to be operated."],
      ["/architecture", "A platform you can trace."],
      ["/security", "Controls that travel with the artifact."],
      ["/observability", "Observe what is actually running."],
      ["/journal", "Engineering is a record of choices."],
      ["/docs", "The decisions are part of the product."],
    ];

    for (const [path, title] of cases) {
      window.history.replaceState({}, "", path);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
      const { unmount } = render(<App />);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
      unmount();
    }
  });

  it("shows a not-found page for an unknown route", () => {
    window.history.replaceState({}, "", "/does-not-exist");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("This route is not part of the lab.");
  });
});
