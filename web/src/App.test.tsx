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

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/platform engineering/i);
    expect(await screen.findByText(/no live status source is currently reachable/i)).toBeInTheDocument();
  });

  it("does not start private dashboard authentication on the public host", () => {
    window.history.replaceState({}, "", "/ops");
    vi.stubGlobal("fetch", vi.fn());

    render(<App />);

    expect(screen.getByText(/tailscale-only operations host/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});
