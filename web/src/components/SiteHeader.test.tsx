import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";

function mobile() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"), media: query,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
}

afterEach(() => vi.unstubAllGlobals());

describe("mobile site navigation", () => {
  it("discloses all public routes and closes on Escape with focus returned", () => {
    mobile();
    render(<App />);
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(navigation).queryByRole("link", { name: "Architecture" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const architecture = within(navigation).getByRole("link", { name: "Architecture" });
    expect(architecture).toHaveAttribute("href", "/architecture");
    architecture.focus();
    fireEvent.keyDown(architecture, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("closes after choosing a destination without preventing the link's native action", () => {
    mobile();
    render(<App />);
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(toggle);
    const link = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("link", { name: "Journal" });
    expect(fireEvent.click(link)).toBe(true);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps private service addresses out of the public navigation", () => {
    mobile();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const links = within(screen.getByRole("navigation", { name: "Primary navigation" })).getAllByRole("link");
    expect(links.every((link) => !/\.lab\.internal|\.ts\.net/.test(link.getAttribute("href") ?? ""))).toBe(true);
  });
});
