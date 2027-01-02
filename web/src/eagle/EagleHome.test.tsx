import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMotion";
import { EagleHome } from "./EagleHome";

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
const connectionDescriptor = Object.getOwnPropertyDescriptor(navigator, "connection");

/** jsdom has no matchMedia, which the site's motion hook reads as "reduce". Say which the visitor prefers, and whether the window is phone-wide. */
function prefersReducedMotion(reduce: boolean, phone = false) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: (reduce && query.includes("prefers-reduced-motion")) || (phone && query === PHONE_QUERY),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
}

beforeEach(() => {
  prefersReducedMotion(false);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  // The strip under the headline asks the public status feed; here the feed is down, and the page must still read.
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (connectionDescriptor) Object.defineProperty(navigator, "connection", connectionDescriptor);
  else Reflect.deleteProperty(navigator, "connection");
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
});

describe("home page: what it says", () => {
  it("names the person and the work under one heading, in landmarks", () => {
    const { container } = render(<EagleHome />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("I run a seven-node Kubernetes platform with GitOps delivery.");
    expect(screen.getByRole("banner")).toHaveTextContent("Sebastien");
    expect(screen.getByRole("banner")).toHaveTextContent("Platform engineer");
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByText("On Proxmox, with observability and security gates.")).toBeInTheDocument();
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
      "/about#contact",
      "/environment",
    ]);

    // One more way in, closed until it is asked for: Evidence, then the pages that show the platform working.
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).getByRole("button", { name: "Evidence" })).toHaveAttribute("aria-expanded", "false");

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
    // (The Evidence menu has a link called "The cluster, live": the heading check above is what proves no section sits under the hero.)
    expect(container.textContent).not.toMatch(/Six layers|Take a look inside/);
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
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("I run a seven-node Kubernetes platform with GitOps delivery.");
    expect(container.querySelectorAll(".cb-card")).toHaveLength(2);
  });

  it.each([
    ["a phone-width window", () => prefersReducedMotion(false, true)],
    ["Save-Data", () => Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true, effectiveType: "4g" } })],
    ["a 2g connection", () => Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: false, effectiveType: "2g" } })],
  ])("downloads no clip on %s, and shows the finished page at once without an intro to skip", (_name, arrange) => {
    arrange();
    vi.useFakeTimers();
    const { container } = render(<EagleHome />);

    // Nothing is waiting on a timer: the words, the cards and the still are there on the first frame.
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("source")).toBeNull();
    expect(container.querySelector('img[src="/assets/eagle-ground.webp"]')).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Skip intro" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("I run a seven-node Kubernetes platform with GitOps delivery.");
    expect(container.querySelectorAll(".cb-card")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/about#contact");
  });

  it("keeps the clip and the skip button on a wide window with a good connection", () => {
    Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: false, effectiveType: "4g" } });
    const { container } = render(<EagleHome />);

    expect(container.querySelector("video")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Skip intro" })).toBeInTheDocument();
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
