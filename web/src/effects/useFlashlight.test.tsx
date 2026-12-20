import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLASHLIGHT_RADIUS, attachFlashlight, useFlashlight } from "./useFlashlight";

const frames: FrameRequestCallback[] = [];
const flush = () => act(() => { while (frames.length) frames.shift()?.(0); });

/** Two 200x100 cards 40px apart: left at x 0-200, right at x 240-440, both at y 0-100; a third far below. */
function mountCards() {
  const layout: Array<[number, number]> = [[0, 0], [240, 0], [0, 900]];
  const cards = layout.map(([left, top]) => {
    const card = document.createElement("div");
    card.dataset.flashlight = "";
    vi.spyOn(card, "getBoundingClientRect").mockReturnValue({
      left, top, width: 200, height: 100, right: left + 200, bottom: top + 100, x: left, y: top, toJSON: () => ({}),
    });
    document.body.append(card);
    return card;
  });
  return cards;
}

function move(x: number, y: number, pointerType = "mouse") {
  const event = new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  document.dispatchEvent(event);
}

beforeEach(() => {
  frames.length = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("flashlight", () => {
  it("does nothing, and costs nothing, when the page has no cards", () => {
    const addListener = vi.spyOn(document, "addEventListener");
    const detach = attachFlashlight();
    expect(addListener).not.toHaveBeenCalled();
    detach();
  });

  it("gives both cards beside a gutter the same pointer, unclamped, and leaves a distant card dark", () => {
    const [left, right, far] = mountCards();
    const detach = attachFlashlight();

    move(220, 50);
    flush();

    expect(left.dataset.lit).toBe("true");
    expect(left.style.getPropertyValue("--fx")).toBe("220.0px");
    expect(left.style.getPropertyValue("--fy")).toBe("50.0px");
    expect(right.dataset.lit).toBe("true");
    expect(right.style.getPropertyValue("--fx")).toBe("-20.0px");
    expect(right.style.getPropertyValue("--fy")).toBe("50.0px");
    expect(far.dataset.lit).toBeUndefined();
    detach();
  });

  it("schedules one frame for a burst of moves and reads the latest position", () => {
    const [left] = mountCards();
    const detach = attachFlashlight();

    move(10, 10);
    move(20, 20);
    move(30, 30);
    expect(frames).toHaveLength(1);
    flush();

    expect(left.style.getPropertyValue("--fx")).toBe("30.0px");
    detach();
  });

  it("turns a card off once the pointer is farther than the radius from its edge", () => {
    const [left] = mountCards();
    const detach = attachFlashlight();

    move(100, 50);
    flush();
    expect(left.dataset.lit).toBe("true");

    move(200 + FLASHLIGHT_RADIUS + 1, 50);
    flush();
    expect(left.dataset.lit).toBeUndefined();
    detach();
  });

  it("measures the distance to the corner, not to each axis", () => {
    const [left] = mountCards();
    const detach = attachFlashlight({ radius: 100 });

    move(200 + 80, 100 + 80); // 80 past each edge: inside either axis, 113px from the corner
    flush();
    expect(left.dataset.lit).toBeUndefined();

    move(200 + 60, 100 + 60); // about 85px from the corner
    flush();
    expect(left.dataset.lit).toBe("true");
    detach();
  });

  it("ignores touch pointers", () => {
    const [left] = mountCards();
    const detach = attachFlashlight();

    move(100, 50, "touch");
    expect(frames).toHaveLength(0);
    expect(left.dataset.lit).toBeUndefined();
    detach();
  });

  it.each([
    ["the pointer leaves the document", () => document.dispatchEvent(new MouseEvent("mouseout", { relatedTarget: null }))],
    ["the window loses focus", () => window.dispatchEvent(new Event("blur"))],
    ["the pointer is cancelled", () => document.dispatchEvent(new Event("pointercancel"))],
  ])("clears the light when %s", (_name, clear) => {
    const [left] = mountCards();
    const detach = attachFlashlight();
    move(100, 50);
    flush();
    expect(left.dataset.lit).toBe("true");

    clear();
    flush();
    expect(left.dataset.lit).toBeUndefined();
    detach();
  });

  it("keeps the light when the pointer only moves from one element to another", () => {
    const [left] = mountCards();
    const detach = attachFlashlight();
    move(100, 50);
    flush();

    document.dispatchEvent(new MouseEvent("mouseout", { relatedTarget: document.body }));
    flush();
    expect(left.dataset.lit).toBe("true");
    detach();
  });

  it("recomputes under a stationary pointer when the page scrolls", () => {
    const [left] = mountCards();
    const rect = vi.spyOn(left, "getBoundingClientRect");
    const detach = attachFlashlight();
    move(100, 50);
    flush();
    expect(left.style.getPropertyValue("--fy")).toBe("50.0px");

    rect.mockReturnValue({ left: 0, top: -30, width: 200, height: 100, right: 200, bottom: 70, x: 0, y: -30, toJSON: () => ({}) });
    window.dispatchEvent(new Event("scroll"));
    flush();
    expect(left.style.getPropertyValue("--fy")).toBe("80.0px");
    detach();
  });

  it("only lights cards the intersection observer reports, and darkens one that scrolls away", () => {
    const [left, right] = mountCards();
    let report: IntersectionObserverCallback = () => {};
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { report = callback; }
      observe(target: Element) { observed.push(target); }
      disconnect = disconnect;
    });
    const detach = attachFlashlight();
    const entry = (target: Element, isIntersecting: boolean) => ({ target, isIntersecting }) as IntersectionObserverEntry;

    expect(observed).toEqual([left, right, expect.anything()]);
    move(220, 50);
    flush();
    expect(left.dataset.lit).toBeUndefined(); // nothing is visible yet

    act(() => report([entry(left, true), entry(right, true)], {} as IntersectionObserver));
    flush();
    expect(left.dataset.lit).toBe("true");
    expect(right.dataset.lit).toBe("true");

    act(() => report([entry(right, false)], {} as IntersectionObserver));
    flush();
    expect(left.dataset.lit).toBe("true");
    expect(right.dataset.lit).toBeUndefined();

    detach();
    expect(disconnect).toHaveBeenCalled();
  });

  it("stays out of the way in forced colours", () => {
    mountCards();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("forced-colors"), media: query }));
    const addListener = vi.spyOn(document, "addEventListener");

    attachFlashlight()();
    expect(addListener).not.toHaveBeenCalled();
  });

  it("removes its listeners, cancels a pending frame and clears the cards on cleanup", () => {
    const [left] = mountCards();
    const detach = attachFlashlight();
    move(100, 50);
    flush();
    move(110, 50);
    expect(frames).toHaveLength(1);

    detach();
    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(left.dataset.lit).toBeUndefined();

    frames.length = 0;
    move(100, 50);
    expect(frames).toHaveLength(0);
  });

  it("is wired to a page by the hook, and unwired when the page unmounts", () => {
    const [left] = mountCards();
    function Page() {
      useFlashlight();
      return null;
    }
    const { unmount } = render(<Page />);

    move(100, 50);
    flush();
    expect(left.dataset.lit).toBe("true");

    unmount();
    expect(left.dataset.lit).toBeUndefined();
  });
});
