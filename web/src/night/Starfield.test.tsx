import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Starfield } from "./Starfield";
import { starCount } from "./stars";

const SIZE = { width: 800, height: 600 };
const STARS = starCount(SIZE.width, SIZE.height);
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
const getContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");
const rectDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getBoundingClientRect");
const observerDescriptor = Object.getOwnPropertyDescriptor(window, "ResizeObserver");

const context = {
  clearRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), setTransform: vi.fn(),
  globalAlpha: 1, fillStyle: "",
};
const alphas: number[] = [];

/** The reduced-motion and phone queries each answer with their own flag. */
function media({ reduce = false, phone = false } = {}) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes("reduce") ? reduce : query.includes("max-width") ? phone : false,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  alphas.length = 0;
  for (const method of [context.clearRect, context.beginPath, context.arc, context.fill, context.setTransform]) method.mockClear();
  // The painter writes its alpha as a property: record each value it sets.
  let alpha = 1;
  Object.defineProperty(context, "globalAlpha", { configurable: true, get: () => alpha, set: (value: number) => { alpha = value; alphas.push(value); } });
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: () => context });
  Object.defineProperty(HTMLCanvasElement.prototype, "getBoundingClientRect", {
    configurable: true, value: () => ({ ...SIZE, top: 0, left: 0, right: SIZE.width, bottom: SIZE.height, x: 0, y: 0, toJSON: () => ({}) }),
  });
  Reflect.deleteProperty(window, "ResizeObserver");
  media();
});

afterEach(() => {
  vi.useRealTimers();
  const restore = (target: object, name: string, descriptor?: PropertyDescriptor) => {
    if (descriptor) Object.defineProperty(target, name, descriptor);
    else Reflect.deleteProperty(target, name);
  };
  restore(window, "matchMedia", matchMediaDescriptor);
  restore(HTMLCanvasElement.prototype, "getContext", getContextDescriptor);
  restore(HTMLCanvasElement.prototype, "getBoundingClientRect", rectDescriptor);
  restore(window, "ResizeObserver", observerDescriptor);
});

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe("Starfield", () => {
  it("is decoration: hidden from assistive technology, and fixed to the window only when asked", () => {
    const { container, rerender } = render(<Starfield />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas).not.toHaveClass("night-sky--fixed");
    rerender(<Starfield fixed />);
    expect(container.querySelector("canvas")).toHaveClass("night-sky--fixed");
  });

  it("draws the whole sky once and then holds still", () => {
    render(<Starfield />);

    expect(context.arc).toHaveBeenCalledTimes(STARS);
    expect(context.clearRect).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    advance(2000);
    expect(context.arc).toHaveBeenCalledTimes(STARS);
  });

  it("sizes the canvas to its box at up to double density", () => {
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 3 });
    const { container } = render(<Starfield />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;

    expect(canvas.width).toBe(SIZE.width * 2);
    expect(canvas.height).toBe(SIZE.height * 2);
    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    Reflect.deleteProperty(window, "devicePixelRatio");
  });

  it("twinkles when it moves, at about 24 frames a second and no faster", () => {
    render(<Starfield moving />);
    const first = context.clearRect.mock.calls.length;
    advance(1000);

    const frames = context.clearRect.mock.calls.length - first;
    expect(frames).toBeGreaterThanOrEqual(20);
    expect(frames).toBeLessThanOrEqual(26);
    expect(context.arc.mock.calls.length).toBe((first + frames) * STARS);
    expect(new Set(alphas.map((value) => value.toFixed(4))).size).toBeGreaterThan(STARS);
  });

  it.each([
    ["reduced motion", { reduce: true }],
    ["a phone", { phone: true }],
  ])("holds still for %s even when asked to move", (_name, options) => {
    media(options);
    render(<Starfield moving />);
    advance(2000);

    expect(context.arc).toHaveBeenCalledTimes(STARS);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps twinkling on a slow connection or with Save-Data on, because it downloads nothing", () => {
    const connection = Object.getOwnPropertyDescriptor(navigator, "connection");
    Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true, effectiveType: "3g" } });
    try {
      render(<Starfield moving />);
      const first = context.clearRect.mock.calls.length;
      advance(1000);

      expect(context.clearRect.mock.calls.length - first).toBeGreaterThanOrEqual(20);
      expect(vi.getTimerCount()).toBe(1);
    } finally {
      if (connection) Object.defineProperty(navigator, "connection", connection);
      else Reflect.deleteProperty(navigator, "connection");
    }
  });

  it("stops its frames when it leaves the page", () => {
    const { unmount } = render(<Starfield moving />);
    advance(500);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it("redraws with the right number of stars when the window is resized", () => {
    render(<Starfield />);
    expect(context.arc).toHaveBeenCalledTimes(STARS);
    context.arc.mockClear();
    SIZE.width = 1440;
    SIZE.height = 900;

    act(() => { window.dispatchEvent(new Event("resize")); });

    expect(context.arc).toHaveBeenCalledTimes(starCount(1440, 900));
    SIZE.width = 800;
    SIZE.height = 600;
  });

  it("leaves a canvas that cannot draw alone instead of failing the page", () => {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: () => null });

    expect(() => render(<Starfield moving />)).not.toThrow();
    expect(vi.getTimerCount()).toBe(0);
  });
});
