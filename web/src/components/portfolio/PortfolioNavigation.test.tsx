import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("portfolio navigation", () => {
  it("opens the topic list and returns focus when dismissed with Escape", () => {
    window.history.replaceState({}, "", "/work");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);
    const summary = screen.getByText("Lab topics");
    const menu = summary.closest("details")!;
    fireEvent.click(summary);
    expect(menu.open).toBe(true);
    const architecture = screen.getByRole("link", { name: "Architecture" });
    architecture.focus();
    fireEvent.keyDown(architecture, { key: "Escape" });
    expect(menu.open).toBe(false);
    expect(summary).toHaveFocus();
  });
});
