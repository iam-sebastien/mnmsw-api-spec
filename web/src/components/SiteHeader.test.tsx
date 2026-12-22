import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { SiteHeader } from "./SiteHeader";

function mobile() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"), media: query,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
  // The home page is the Eagle hero, which has no site header, so the header is exercised on an inner page.
  window.history.replaceState({}, "", "/architecture");
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("current page in the navigation", () => {
  it("marks a page under a link's address as that section, without calling it the current page", () => {
    vi.stubGlobal("matchMedia", undefined);
    render(<SiteHeader activePath="/architecture/anything" reducedMotion />);
    expect(screen.getByRole("link", { name: "Architecture" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "About" })).not.toHaveAttribute("aria-current");
  });
});

describe("mobile site navigation", () => {
  it("discloses the ways in and closes on Escape with focus returned", () => {
    mobile();
    render(<App />);
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(navigation).queryByRole("link", { name: "Explore environment" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const explore = within(navigation).getByRole("link", { name: "Explore environment" });
    expect(explore).toHaveAttribute("href", "/environment");
    expect(within(navigation).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/", "/architecture", "/about", "/resume", "/environment"]);
    explore.focus();
    fireEvent.keyDown(explore, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("closes after choosing a destination without preventing the link's native action", () => {
    mobile();
    render(<App />);
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(toggle);
    const link = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("link", { name: "About" });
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
