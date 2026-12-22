import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EagleHome } from "./EagleHome";

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");

/** jsdom has no matchMedia, which the site's motion hook reads as "reduce". Say which the visitor prefers. */
function prefersReducedMotion(reduce: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
}

beforeEach(() => {
  prefersReducedMotion(false);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
});

describe("home page: what it says", () => {
  it("names the person and the work under one heading, in landmarks", () => {
    const { container } = render(<EagleHome />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Watch from altitude");
    expect(screen.getByRole("banner")).toHaveTextContent("Sebastien");
    expect(screen.getByRole("banner")).toHaveTextContent("Platform engineer");
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByText(/seven-node Kubernetes platform on Proxmox/)).toBeInTheDocument();
    // The picture is decoration: the big word behind the bird is not read out as a second heading or label.
    expect(container.querySelector(".eh-scene")).toHaveAttribute("aria-hidden", "true");
  });

  it("carries only figures the rest of the site publishes, and none of the template's", () => {
    const { container } = render(<EagleHome />);

    const text = container.textContent ?? "";
    for (const published of ["1h 46m", "7 nodes", "build 24", "Three control planes and four workers"]) {
      expect(text, published).toContain(published);
    }
    for (const invented of [/EAGLE/, /320/, /12ms/, /99\.98/, /threat/i, /Start free/, /Sign in/, /Get access/, /Trusted by/]) {
      expect(text, String(invented)).not.toMatch(invented);
    }
    // No stock avatars, no leftover replay control.
    expect(container.querySelectorAll("img[src*='avatar']")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "replay" })).toBeNull();
  });

  it("links every action to a page that exists, and to nothing private", () => {
    render(<EagleHome />);

    const hrefs = (scope: HTMLElement) => within(scope).getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs(screen.getByRole("navigation", { name: "Primary" }))).toEqual([
      "/architecture",
      "/about",
      "/resume",
      "/environment",
    ]);

    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: "See the architecture" })).toHaveAttribute("href", "/architecture");
    expect(within(main).getByRole("link", { name: "Explore the environment" })).toHaveAttribute("href", "/environment");
    expect(within(main).getByRole("link", { name: /Run from a public Git repository/ })).toHaveAttribute(
      "href",
      "https://github.com/iam-sebastien/mnmsw-k8s/tree/main",
    );
    expect(
      within(main).getByRole("link", { name: /build 24 reached staging validation in 1 hour 46 minutes/ }),
    ).toHaveAttribute("href", "/ci-cd/run");
    expect(within(main).getByRole("link", { name: /seven nodes, three control planes and four workers/ })).toHaveAttribute(
      "href",
      "/kubernetes",
    );

    for (const link of screen.getAllByRole("link")) {
      const href = link.getAttribute("href") ?? "";
      expect(href, link.textContent ?? "").not.toBe("");
      expect(href, href).not.toMatch(/ts\.net|lab\.internal|10\.10\.|\.svc|metrics/);
    }
    // The only way off the site is marked for people who cannot see the arrow.
    expect(screen.getAllByText("(external site)", { exact: false }).length).toBeGreaterThan(0);
  });

  it("ends with the hero: no sections or footer under it", () => {
    const { container } = render(<EagleHome />);

    expect(screen.getAllByRole("heading").map((heading) => heading.tagName)).toEqual(["H1"]);
    expect(screen.queryByRole("contentinfo")).toBeNull();
    expect(container.textContent).not.toMatch(/Six layers|The cluster, live|Take a look inside/);
    expect(screen.getAllByRole("link", { name: /See the architecture/ })).toHaveLength(1);
  });

  it("lets a keyboard user skip to the content", () => {
    render(<EagleHome />);

    expect(screen.getAllByRole("link")[0]).toHaveTextContent("Skip to content");
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "#hero-main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "hero-main");
  });
});

describe("home page: motion", () => {
  it("plays the clip in both codecs over the still, from this site's own assets", () => {
    const { container } = render(<EagleHome />);

    const video = container.querySelector("video")!;
    expect(video).toHaveAttribute("autoplay");
    expect(video.muted).toBe(true);
    expect([...video.querySelectorAll("source")].map((source) => source.getAttribute("src"))).toEqual([
      "/assets/eagle-flight.webm",
      "/assets/eagle-flight.mp4",
    ]);
    const sources = [...container.querySelectorAll("img")].map((image) => image.getAttribute("src") ?? "");
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every((src) => src.startsWith("/assets/"))).toBe(true);
    // Decorative: every image has an empty alt, so a screen reader skips them.
    expect([...container.querySelectorAll("img")].every((image) => image.getAttribute("alt") === "")).toBe(true);
  });

  it("offers to skip the intro, and stops the clip when asked", () => {
    render(<EagleHome />);

    fireEvent.click(screen.getByRole("button", { name: "Skip intro" }));

    expect(screen.queryByRole("button", { name: "Skip intro" })).toBeNull();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("takes the skip button away when the clip has ended", () => {
    vi.useFakeTimers();
    render(<EagleHome />);
    expect(screen.getByRole("button", { name: "Skip intro" })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6200);
    });

    expect(screen.queryByRole("button", { name: "Skip intro" })).toBeNull();
  });

  it("goes straight to the finished page, with no clip, when the visitor asks for less motion", () => {
    prefersReducedMotion(true);
    const { container } = render(<EagleHome />);

    expect(container.querySelector("video")).toBeNull();
    expect(screen.queryByRole("button", { name: "Skip intro" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Watch from altitude");
    expect(container.querySelectorAll(".cb-card")).toHaveLength(2);
  });
});

describe("home page: narrow-screen menu", () => {
  it("opens and closes the links from a button that says which it is doing", () => {
    render(<EagleHome />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", "eh-nav");

    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Close" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: "Primary" })).toHaveAttribute("data-open");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Menu" })).toHaveFocus();
    expect(screen.getByRole("navigation", { name: "Primary" })).not.toHaveAttribute("data-open");
  });
});
