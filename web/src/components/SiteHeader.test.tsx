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

describe("the slot for one page's own tool", () => {
  it("is the last thing in the bar and empty on every page that has no tool, so the keyboard order is the visual order", () => {
    vi.stubGlobal("matchMedia", undefined);
    const handed: (HTMLElement | null)[] = [];
    const { container } = render(<SiteHeader activePath="/architecture" reducedMotion toolsRef={(element) => handed.push(element)} />);
    const slot = container.querySelector(".nav-tools");
    expect(slot).toBeEmptyDOMElement();
    expect(slot?.parentElement?.lastElementChild).toBe(slot);
    expect(handed).toContain(slot); // the page is handed the place, to put its tool in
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
    // On a phone the Evidence links are part of the folded menu, under their own heading, right after Architecture.
    expect(within(navigation).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/", "/architecture", "/kubernetes", "/ci-cd", "/devsecops", "/observability", "/live",
        "/kubernetes/restore-drill", "/about", "/resume", "/about#contact", "/environment"]);
    expect(within(navigation).getByRole("group", { name: "Evidence" })).toBeInTheDocument();
    expect(within(navigation).queryByRole("button", { name: "Evidence" })).toBeNull();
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
