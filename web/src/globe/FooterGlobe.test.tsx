import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ reduced: false }));
vi.mock("@/hooks/useMotion", () => ({ useReducedMotion: () => env.reduced }));
const paint = vi.hoisted(() => ({ calls: [] as number[] }));
vi.mock("./paint", () => ({ paintGlobe: (_c: unknown, _w: number, _h: number, spin: number) => paint.calls.push(spin) }));

import { STILL_SPIN } from "./globeMath";
import { FooterGlobe } from "./FooterGlobe";

type Frame = (now: number) => void;
let frames: Map<number, Frame>;
let next: number;
let intersect: (visible: boolean) => void;

beforeEach(() => {
  env.reduced = false;
  paint.calls = [];
  frames = new Map();
  next = 1;
  vi.stubGlobal("requestAnimationFrame", (callback: Frame) => {
    frames.set(next, callback);
    return next++;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = (visible) => callback([{ isIntersecting: visible }]);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  HTMLCanvasElement.prototype.getContext = (() => ({})) as never;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 400, height: 400, top: 0, left: 0, right: 400, bottom: 400, x: 0, y: 0, toJSON: () => ({}) });
});
afterEach(() => vi.unstubAllGlobals());

const tick = (now: number) => {
  const pending = [...frames.entries()];
  frames.clear();
  act(() => pending.forEach(([, callback]) => callback(now)));
};

describe("the footer globe", () => {
  it("is hidden from assistive technology and says nothing", () => {
    const { container } = render(<FooterGlobe />);
    const globe = container.querySelector(".globe");
    expect(globe?.getAttribute("aria-hidden")).toBe("true");
    expect(globe?.textContent).toBe("");
  });

  it("draws nothing until it is near the window", () => {
    render(<FooterGlobe />);
    expect(paint.calls).toHaveLength(0);
    act(() => intersect(true));
    expect(paint.calls.length).toBeGreaterThan(0);
    expect(frames.size).toBe(1);
  });

  it("keeps turning while it is on screen, and one frame is not the next", () => {
    render(<FooterGlobe />);
    act(() => intersect(true));
    tick(1000);
    tick(1500); // half a second on: 6 degrees, so the next frame is a different picture
    const [earlier, later] = paint.calls.slice(-2);
    expect(later).not.toBe(earlier);
  });

  it("skips frames that come faster than thirty a second", () => {
    render(<FooterGlobe />);
    act(() => intersect(true));
    tick(1000);
    const drawn = paint.calls.length;
    tick(1010);
    expect(paint.calls).toHaveLength(drawn);
  });

  it("stops asking for frames once it has left the window", () => {
    render(<FooterGlobe />);
    act(() => intersect(true));
    expect(frames.size).toBe(1);
    act(() => intersect(false));
    expect(frames.size).toBe(0);
  });

  it("with reduced motion is drawn once, in one pose, and never loops", () => {
    env.reduced = true;
    const { container } = render(<FooterGlobe />);
    act(() => intersect(true));
    expect(paint.calls).toEqual([STILL_SPIN]);
    expect(frames.size).toBe(0);
    expect(container.querySelector(".globe")?.getAttribute("data-motion")).toBe("still");
  });

  it("does not fail where there is no 2D context", () => {
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
    render(<FooterGlobe />);
    expect(() => act(() => intersect(true))).not.toThrow();
    expect(frames.size).toBe(0);
  });

  it("pauses while the tab is hidden and resumes when it shows", () => {
    render(<FooterGlobe />);
    act(() => intersect(true));
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(frames.size).toBe(0);
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(frames.size).toBe(1);
  });
});
