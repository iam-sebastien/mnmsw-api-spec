import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { skyAvailable } from "@/sky/painter";
import { setSky, sky } from "@/sky/store";
import { flightLine } from "./content";
import { NightHome } from "./NightHome";

vi.mock("@/sky/painter", () => ({ skyAvailable: vi.fn(() => true) }));

const STATUS = { status: "healthy" as const, checked_at: new Date().toISOString(), applications: [], loading: false, stale: false };
const VIEWPORT = 800;
const STAGE = 2240; // what 280svh is in an 800px window
const HEADER = 81;
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
const innerHeightDescriptor = Object.getOwnPropertyDescriptor(window, "innerHeight");
const rectDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "getBoundingClientRect");
const offsetHeightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

let stageTop = 0;
let siteHeader: HTMLElement;

function media(reduce: boolean, fine = false) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => ({ matches: query.includes("reduce") ? reduce : query.includes("pointer: fine") ? fine : false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  });
}

/** The page is scrolled so that the stage's top is here. */
function scrollTo(top: number) {
  stageTop = top;
  act(() => { window.dispatchEvent(new Event("scroll")); });
}

const html = document.documentElement;
const hero = () => document.querySelector("[data-layer='hero']") as HTMLElement;
const beyond = () => document.querySelector("[data-layer='beyond']") as HTMLElement;
const cue = () => document.querySelector("[data-layer='cue']") as HTMLElement;
const stage = () => document.querySelector(".night-stage") as HTMLElement;
const opacity = (layer: HTMLElement) => Number(layer.style.opacity);

beforeEach(() => {
  stageTop = 0;
  media(false);
  vi.mocked(skyAvailable).mockReturnValue(true);
  setSky({ progress: 1, dim: 1, drift: 0, lost: false });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: VIEWPORT });
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: HTMLElement) {
      const flying = this.classList.contains("night-stage");
      return { top: flying ? stageTop : 0, left: 0, right: 0, bottom: 0, width: 0, height: flying ? STAGE : 0, x: 0, y: 0, toJSON: () => ({}) };
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, value: HEADER });
  // The page's own header is not part of the home page; it is what the stage is drawn up under.
  siteHeader = document.createElement("header");
  siteHeader.className = "site-header";
  document.body.append(siteHeader);
});

afterEach(() => {
  siteHeader.remove();
  const restore = (target: object, name: string, descriptor?: PropertyDescriptor) => {
    if (descriptor) Object.defineProperty(target, name, descriptor);
    else Reflect.deleteProperty(target, name);
  };
  restore(window, "matchMedia", matchMediaDescriptor);
  restore(window, "innerHeight", innerHeightDescriptor);
  restore(HTMLElement.prototype, "getBoundingClientRect", rectDescriptor);
  restore(HTMLElement.prototype, "offsetHeight", offsetHeightDescriptor);
});

describe("the home page's flight", () => {
  it("opens at the cabin wall: the words in place, the header bare, the sky at its start", () => {
    render(<NightHome status={STATUS} />);

    expect(stage()).toHaveAttribute("data-flying");
    expect(html.dataset.flight).toBe("wall");
    expect(opacity(hero())).toBe(1);
    expect(hero().style.visibility).toBe("visible");
    expect(sky.progress).toBe(0);
    expect(sky.dim).toBe(0);
  });

  it("is drawn up under the sticky header, so the first screen is the window's whole height", () => {
    render(<NightHome status={STATUS} />);

    expect(stage().style.marginTop).toBe(`-${HEADER}px`);
  });

  it("holds the line in the sky as decoration: the same figure as the tile, hidden from assistive technology", () => {
    render(<NightHome status={STATUS} />);

    expect(beyond()).toHaveAttribute("aria-hidden", "true");
    expect(beyond()).toHaveTextContent(flightLine());
    expect(flightLine()).toBe("Merge to a scanned staging in 1 hour 46 minutes");
  });

  it("says to scroll on the first screen, as decoration, and takes it back with the first scroll", () => {
    render(<NightHome status={STATUS} />);

    expect(cue()).toHaveAttribute("aria-hidden", "true");
    expect(cue()).toHaveTextContent("Scroll");
    expect(opacity(cue())).toBe(1);
    expect(cue().style.visibility).toBe("visible");

    scrollTo(-0.02 * (STAGE - VIEWPORT));
    expect(opacity(cue())).toBeLessThan(1);

    scrollTo(-0.1 * (STAGE - VIEWPORT));
    expect(opacity(cue())).toBe(0);
    expect(cue().style.visibility).toBe("hidden");

    scrollTo(0);
    expect(opacity(cue())).toBe(1);
  });

  it("takes the words off the wall as the page scrolls, and out of the tab order with them", () => {
    render(<NightHome status={STATUS} />);

    scrollTo(-0.06 * (STAGE - VIEWPORT));
    expect(opacity(hero())).toBeGreaterThan(0);
    expect(opacity(hero())).toBeLessThan(1);
    expect(hero().style.visibility).toBe("visible");

    scrollTo(-0.3 * (STAGE - VIEWPORT));
    expect(opacity(hero())).toBe(0);
    expect(hero().style.visibility).toBe("hidden");
    expect(html.dataset.flight).toBe("bar");
    expect(sky.progress).toBeCloseTo(0.3, 5);
  });

  it("brings the line in once the camera is through, then dims the sky for reading as the stage leaves", () => {
    render(<NightHome status={STATUS} />);
    expect(beyond().style.visibility).toBe("hidden");

    scrollTo(-0.9 * (STAGE - VIEWPORT));
    expect(opacity(beyond())).toBe(1);
    expect(beyond().style.visibility).toBe("visible");
    expect(hero().style.visibility).toBe("hidden");
    expect(sky.dim).toBe(0);

    scrollTo(-(STAGE - VIEWPORT) - 600);
    expect(sky.progress).toBe(1);
    expect(sky.dim).toBeGreaterThan(0.3);
  });

  it("streams the clouds only once the stage is behind: no drift through the flight, then more with each pixel scrolled", () => {
    render(<NightHome status={STATUS} />);

    scrollTo(-0.9 * (STAGE - VIEWPORT));
    expect(sky.drift).toBe(0);
    scrollTo(-(STAGE - VIEWPORT));
    expect(sky.drift).toBe(0);

    scrollTo(-(STAGE - VIEWPORT) - 500);
    const first = sky.drift;
    expect(first).toBeGreaterThan(0);
    scrollTo(-(STAGE - VIEWPORT) - 1500);
    expect(sky.drift).toBeGreaterThan(first);

    scrollTo(-(STAGE - VIEWPORT) - 500);
    expect(sky.drift).toBeCloseTo(first, 10);
    scrollTo(0);
    expect(sky.drift).toBe(0);
  });

  it("plays backwards: scrolling back to the top puts the wall, the words and the bare header back", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.9 * (STAGE - VIEWPORT));

    scrollTo(0);

    expect(opacity(hero())).toBe(1);
    expect(hero().style.visibility).toBe("visible");
    expect(beyond().style.visibility).toBe("hidden");
    expect(html.dataset.flight).toBe("wall");
    expect(sky.progress).toBe(0);
  });

  it("measures again when the window is resized, header included", () => {
    render(<NightHome status={STATUS} />);
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, value: 64 });

    act(() => { window.dispatchEvent(new Event("resize")); });

    expect(stage().style.marginTop).toBe("-64px");
  });

  it("leaves the page as it found it: header, sky and stage", () => {
    const { unmount } = render(<NightHome status={STATUS} />);
    scrollTo(-0.5 * (STAGE - VIEWPORT));

    unmount();

    expect(html.dataset.flight).toBeUndefined();
    expect(sky).toMatchObject({ progress: 1, dim: 1 });
    expect(stage()).toBeNull();
  });

  it("keeps every word in the page's own reading order, whatever the flight is doing", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.9 * (STAGE - VIEWPORT));

    // The headline and both buttons stay in the page (a faded layer is hidden, not removed), and the heading is still the only h1.
    expect(screen.getAllByRole("heading", { level: 1, hidden: true })).toHaveLength(1);
    expect(hero().querySelector("a[href='/architecture']")).not.toBeNull();
    expect(hero().querySelector("a[href='#run']")).not.toBeNull();
  });
});

describe("the home page without the flight", () => {
  it("is an ordinary page for anyone who asked for reduced motion", () => {
    media(true);
    render(<NightHome status={STATUS} />);

    expect(stage()).not.toHaveAttribute("data-flying");
    expect(stage().style.marginTop).toBe("");
    expect(document.querySelector("[data-layer='beyond']")).toBeNull();
    expect(document.querySelector("[data-layer='cue']")).toBeNull(); // nothing to scroll into, so nothing to say it
    expect(html.dataset.flight).toBeUndefined();
    expect(screen.getByRole("link", { name: "See the architecture" })).toBeVisible();
    scrollTo(-1000);
    expect(hero().style.opacity).toBe("");
    expect(sky).toMatchObject({ progress: 1, dim: 1 });
  });

  it("is an ordinary page where the browser cannot draw the sky", () => {
    vi.mocked(skyAvailable).mockReturnValue(false);
    render(<NightHome status={STATUS} />);

    expect(stage()).not.toHaveAttribute("data-flying");
    expect(document.querySelector("[data-layer='beyond']")).toBeNull();
    expect(html.dataset.flight).toBeUndefined();
  });

  it("stands the flight down if the graphics context is lost half way through", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.5 * (STAGE - VIEWPORT));
    expect(html.dataset.flight).toBe("bar");

    act(() => setSky({ lost: true }));

    expect(stage()).not.toHaveAttribute("data-flying");
    expect(document.querySelector("[data-layer='beyond']")).toBeNull();
    expect(html.dataset.flight).toBeUndefined();
    expect(sky).toMatchObject({ progress: 1, dim: 1, lost: true });
  });
});

describe("the flight with a mouse", () => {
  /** Animation frames, run by hand: each call to `frame` is one 16 ms frame. */
  const queue: FrameRequestCallback[] = [];
  let clock = 0;
  const frame = () => {
    clock += 16;
    const due = queue.splice(0);
    act(() => { for (const callback of due) callback(performance.now() + clock); });
  };
  const settle = () => { for (let i = 0; i < 200 && queue.length; i++) frame(); };

  beforeEach(() => {
    queue.length = 0;
    clock = 0;
    media(false, true);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => queue.push(callback));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens where the page is, with nothing waiting to be drawn", () => {
    render(<NightHome status={STATUS} />);

    expect(sky.progress).toBe(0);
    expect(queue).toHaveLength(0);
  });

  it("glides the camera to where the page has been scrolled, in step with the words and the header", () => {
    render(<NightHome status={STATUS} />);

    scrollTo(-0.5 * (STAGE - VIEWPORT));
    expect(sky.progress).toBe(0);
    expect(html.dataset.flight).toBe("wall");
    frame();
    expect(sky.progress).toBeGreaterThan(0);
    expect(sky.progress).toBeLessThan(0.5);
    settle();

    expect(sky.progress).toBeCloseTo(0.5, 2);
    expect(html.dataset.flight).toBe("bar");
    expect(opacity(hero())).toBe(0);
    expect(hero().style.visibility).toBe("hidden");
  });

  it("is drawn from one eased position, so the camera and the words never disagree about where the flight is", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.5 * (STAGE - VIEWPORT));

    for (let i = 0; i < 12; i++) {
      frame();
      const expectedHero = 1 - Math.min(1, Math.max(0, sky.progress / 0.13)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, sky.progress / 0.13)));
      expect(opacity(hero())).toBeCloseTo(expectedHero, 2);
    }
  });

  it("plays backwards too, and asks for no more frames once it is back", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.5 * (STAGE - VIEWPORT));
    settle();

    scrollTo(0);
    settle();

    expect(sky.progress).toBe(0);
    expect(html.dataset.flight).toBe("wall");
    expect(opacity(hero())).toBe(1);
    expect(queue).toHaveLength(0);
  });

  it("measures a resize at once, without gliding to the new size", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.3 * (STAGE - VIEWPORT));
    settle();

    act(() => { window.dispatchEvent(new Event("resize")); });

    expect(sky.progress).toBeCloseTo(0.3, 2);
    expect(queue).toHaveLength(0);
  });

  it("gives its frame back when the page is left", () => {
    const { unmount } = render(<NightHome status={STATUS} />);
    scrollTo(-0.5 * (STAGE - VIEWPORT));

    unmount();

    expect(sky).toMatchObject({ progress: 1, dim: 1 });
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
  });

  it("gives the words depth as well as a slide: they come toward the glass as they go", () => {
    render(<NightHome status={STATUS} />);
    scrollTo(-0.06 * (STAGE - VIEWPORT));
    settle();

    expect(hero().style.transform).toMatch(/^perspective\(900px\) translate3d\(-\d+(\.\d+)?px, 0(px)?, \d+(\.\d+)?px\)$/);
    expect(parseFloat(/, ([\d.]+)px\)$/.exec(hero().style.transform)![1]!)).toBeGreaterThan(0);
  });
});
