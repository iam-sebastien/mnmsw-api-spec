import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { readFileSync } from "node:fs";
import { SiteHeader } from "./SiteHeader";

function mobile() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"), media: query,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
  // The home page is the Eagle hero, which has no site header, so the header is exercised on an inner page.
  window.history.replaceState({}, "", "/skills");
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("the bar's links are all plain text", () => {
  it("draws Explore environment like the other links (no class of its own), and has no sound button", () => {
    vi.stubGlobal("matchMedia", undefined);
    render(<SiteHeader activePath="/skills" reducedMotion />);
    const links = within(screen.getByRole("navigation", { name: "Primary navigation" })).getAllByRole("link").filter((link) => link.dataset.id);
    expect(links.map((link) => link.textContent)).toEqual(["Home", "Skills", "Interview Q&A", "Books", "Explore environment"]);
    for (const link of links) expect([...link.classList]).toEqual(["animated-background-item"]);
    expect(screen.queryByRole("button", { name: /sound/i })).toBeNull();
  });

  it("marks the current page with brighter text and the soft fill, and underlines no link and fills none solid", () => {
    const sheet = `${readFileSync("src/styles.css", "utf8")}\n${readFileSync("src/styles/navigation.css", "utf8")}`;
    expect(sheet).not.toMatch(/\.nav-links[^{}]*\[aria-current[^{}]*\{[^}]*text-decoration:\s*underline/);
    expect(sheet).not.toMatch(/\.site-header[^{}]*\[aria-current[^{}]*\{[^}]*text-decoration:\s*underline/);
    expect(sheet).not.toMatch(/nav-cta/);
  });
});

describe("current page in the navigation", () => {
  it("marks a page under a link's address as that section, without calling it the current page", () => {
    vi.stubGlobal("matchMedia", undefined);
    render(<SiteHeader activePath="/skills/anything" reducedMotion />);
    expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Books" })).not.toHaveAttribute("aria-current");
  });

  it("puts Home first in the bar, ahead of Skills, and marks it only on the home page", () => {
    vi.stubGlobal("matchMedia", undefined);
    const home = render(<SiteHeader activePath="/" reducedMotion />);
    const labels = within(screen.getByRole("navigation", { name: "Primary navigation" })).getAllByRole("link").map((link) => link.textContent);
    expect(labels.slice(labels.indexOf("Home"), labels.indexOf("Home") + 2)).toEqual(["Home", "Skills"]);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    home.unmount();
    render(<SiteHeader activePath="/skills" reducedMotion />);
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("aria-current", "page");
  });

  it("puts Books right after Interview Q&A and marks it on its own page", () => {
    vi.stubGlobal("matchMedia", undefined);
    const own = render(<SiteHeader activePath="/books" reducedMotion />);
    const labels = within(screen.getByRole("navigation", { name: "Primary navigation" })).getAllByRole("link").map((link) => link.textContent);
    expect(labels.slice(labels.indexOf("Interview Q&A"), labels.indexOf("Interview Q&A") + 2)).toEqual(["Interview Q&A", "Books"]);
    expect(screen.getByRole("link", { name: "Books" })).toHaveAttribute("href", "/books");
    expect(screen.getByRole("link", { name: "Books" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Interview Q&A" })).not.toHaveAttribute("aria-current");
    own.unmount();
  });

  it("marks Interview Q&A on its own page and on a book's page under it", () => {
    vi.stubGlobal("matchMedia", undefined);
    const own = render(<SiteHeader activePath="/study" reducedMotion />);
    expect(screen.getByRole("link", { name: "Interview Q&A" })).toHaveAttribute("aria-current", "page");
    own.unmount();
    render(<SiteHeader activePath="/study/kubernetes" reducedMotion />);
    expect(screen.getByRole("link", { name: "Interview Q&A" })).toHaveAttribute("aria-current", "true");
  });
});

describe("the slot for one page's own tool", () => {
  it("is the last thing in the bar and empty on every page that has no tool, so the keyboard order is the visual order", () => {
    vi.stubGlobal("matchMedia", undefined);
    const handed: (HTMLElement | null)[] = [];
    const { container } = render(<SiteHeader activePath="/skills" reducedMotion toolsRef={(element) => handed.push(element)} />);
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
    // The same five ways in as the wide bar: no Evidence group, no Contact link and no About, and Books sits right after Interview Q&A.
    expect(within(navigation).getAllByRole("link").map((link) => link.getAttribute("href")))
      .toEqual(["/", "/", "/skills", "/study", "/books", "/environment"]);
    expect(within(navigation).queryByRole("link", { name: "About" })).toBeNull();
    expect(within(navigation).queryByRole("group", { name: "Evidence" })).toBeNull();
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
    const link = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("link", { name: "Skills" });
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
