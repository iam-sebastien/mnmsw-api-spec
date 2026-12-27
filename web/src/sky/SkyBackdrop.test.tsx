import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { glStub, lastUniform, type GlStub } from "./gl-stub";
import { forgetSkyProbe } from "./painter";
import { SkyBackdrop } from "./SkyBackdrop";
import { setSky, sky } from "./store";

const SIZE = { width: 800, height: 600 };
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
const getContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");
const rectDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getBoundingClientRect");
const observerDescriptor = Object.getOwnPropertyDescriptor(window, "ResizeObserver");

let gl: GlStub;
const stars = { clearRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), setTransform: vi.fn(), globalAlpha: 1, fillStyle: "" };

function media({ reduce = false, phone = false } = {}) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes("reduce") ? reduce : query.includes("max-width") ? phone : false,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })),
  });
}

/** A browser that can draw WebGL (and the 2D stars, for the fallback), or one that can do neither. */
function browser({ webgl = true } = {}) {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: (kind: string) => (kind === "webgl" ? (webgl ? gl : null) : kind === "2d" ? stars : null),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  gl = glStub();
  for (const method of [stars.clearRect, stars.beginPath, stars.arc, stars.fill, stars.setTransform]) method.mockClear();
  Object.defineProperty(HTMLCanvasElement.prototype, "getBoundingClientRect", {
    configurable: true, value: () => ({ ...SIZE, top: 0, left: 0, right: SIZE.width, bottom: SIZE.height, x: 0, y: 0, toJSON: () => ({}) }),
  });
  Reflect.deleteProperty(window, "ResizeObserver");
  forgetSkyProbe();
  setSky({ progress: 1, dim: 1, drift: 0, lost: false });
  media();
  browser();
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
  Reflect.deleteProperty(window, "devicePixelRatio");
});

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const draws = () => gl.drawArrays.mock.calls.length;

describe("the sky backdrop", () => {
  it("is decoration: a canvas fixed to the window, hidden from assistive technology", () => {
    const { container } = render(<SkyBackdrop />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;

    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas).toHaveClass("night-sky", "night-sky--fixed");
  });

  it("draws the open sky once, dimmed for reading, and then holds still", () => {
    render(<SkyBackdrop />);

    expect(lastUniform(gl, "uP")).toBe(1);
    expect(lastUniform(gl, "uDim")).toBe(1);
    const first = draws();
    expect(first).toBeGreaterThanOrEqual(1);
    advance(2000);
    expect(draws()).toBe(first);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("draws below the screen's own pixels: one pixel to a point at most, and less while it drifts", () => {
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 3 });
    const { container, unmount } = render(<SkyBackdrop />);
    const still = container.querySelector("canvas") as HTMLCanvasElement;
    expect([still.width, still.height]).toEqual([Math.round(800 * 0.9), Math.round(600 * 0.9)]);
    unmount();

    const moving = render(<SkyBackdrop moving />).container.querySelector("canvas") as HTMLCanvasElement;
    expect([moving.width, moving.height]).toEqual([600, 450]);
  });

  it("follows the flight: it eases to the page's numbers and then stops asking for frames", () => {
    render(<SkyBackdrop />);

    act(() => setSky({ progress: 0, dim: 0 }));
    advance(80);
    expect(lastUniform(gl, "uP")).toBeGreaterThan(0.1); // on its way, not there yet
    expect(lastUniform(gl, "uP")).toBeLessThan(1);
    advance(2000);

    expect(lastUniform(gl, "uP")).toBe(0);
    expect(lastUniform(gl, "uDim")).toBe(0);
    const settled = draws();
    advance(2000);
    expect(draws()).toBe(settled);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("streams the cloud deck with the page's scroll: the drift is eased toward where the page says, drawn, and then the frames stop", () => {
    render(<SkyBackdrop />);
    act(() => setSky({ progress: 1, dim: 1 }));
    advance(500);
    expect(lastUniform(gl, "uDrift") ?? 0).toBe(0);

    act(() => setSky({ drift: 2 }));
    advance(16);
    const first = lastUniform(gl, "uDrift") ?? 0;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(2);

    advance(2000);
    expect(lastUniform(gl, "uDrift")).toBe(2);
    const settled = draws();
    advance(2000);
    expect(draws()).toBe(settled);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("drifts its clouds at about 30 frames a second while it is being watched, and stops once it is for reading", () => {
    render(<SkyBackdrop moving />);
    act(() => setSky({ progress: 1, dim: 0 }));
    advance(2000);
    const before = draws();
    advance(1000);

    expect(draws() - before).toBeGreaterThanOrEqual(25);
    expect(draws() - before).toBeLessThanOrEqual(36);
    expect((lastUniform(gl, "uTime") ?? 0)).toBeGreaterThan(2);

    act(() => setSky({ dim: 1 }));
    advance(2000);
    const settled = draws();
    advance(2000);
    expect(draws()).toBe(settled);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["reduced motion", { reduce: true }],
    ["a phone", { phone: true }],
  ])("does not drift for %s, even where it is asked to move", (_name, options) => {
    media(options);
    render(<SkyBackdrop moving />);
    act(() => setSky({ progress: 1, dim: 0 }));
    advance(2000);
    const settled = draws();
    advance(2000);

    expect(draws()).toBe(settled);
    expect(lastUniform(gl, "uTime")).toBe(14);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("still follows the page's flight on a phone: it redraws as the page scrolls", () => {
    media({ phone: true });
    render(<SkyBackdrop moving />);

    act(() => setSky({ progress: 0.3, dim: 0 }));
    advance(2000);

    expect(lastUniform(gl, "uP")).toBe(0.3);
  });

  it("follows the pointer a little, only where it also drifts", () => {
    render(<SkyBackdrop moving />);
    act(() => setSky({ dim: 0 }));
    act(() => { window.dispatchEvent(new PointerEvent("pointermove", { clientX: window.innerWidth, clientY: 0 })); });
    advance(2000);

    const mouse = gl.uniform2f.mock.calls.filter((call) => call[0] === "uMouse").at(-1)!;
    expect(mouse[1]).toBeCloseTo(0.5, 2);
    expect(mouse[2]).toBeCloseTo(0.5, 2);
  });

  it("redraws at the new size when the window is resized, without waiting for a frame", () => {
    const { container } = render(<SkyBackdrop />);
    const before = draws();
    SIZE.width = 1440;
    SIZE.height = 900;

    act(() => { window.dispatchEvent(new Event("resize")); });

    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect([canvas.width, canvas.height]).toEqual([Math.round(1440 * 0.9), Math.round(900 * 0.9)]);
    expect(draws()).toBeGreaterThan(before);
    SIZE.width = 800;
    SIZE.height = 600;
  });

  it("frees its program and its frames when it leaves the page", () => {
    const { unmount } = render(<SkyBackdrop moving />);
    act(() => setSky({ dim: 0 }));
    advance(500);
    expect(vi.getTimerCount()).toBe(1);
    const freed = gl.deleteProgram.mock.calls.length;

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    expect(gl.deleteProgram.mock.calls.length).toBe(freed + 1);
  });

  it("gives way to the stars where WebGL is not there", () => {
    browser({ webgl: false });
    const { container } = render(<SkyBackdrop />);

    expect(gl.drawArrays).not.toHaveBeenCalled();
    expect(stars.arc).toHaveBeenCalled();
    expect(container.querySelector("canvas")).toHaveClass("night-sky--fixed");
  });

  it("gives way to the stars if the graphics context is lost after it has started", () => {
    const { container } = render(<SkyBackdrop />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const lost = new Event("webglcontextlost", { cancelable: true });

    act(() => { canvas.dispatchEvent(lost); });

    expect(lost.defaultPrevented).toBe(true);
    expect(sky.lost).toBe(true);
    expect(stars.arc).toHaveBeenCalled();
  });
});
