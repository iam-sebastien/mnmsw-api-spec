import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { LiquidMetalCanvas } from "./LiquidMetalCanvas";

const TEXTURE = 8;

/** A WebGL2 stand-in: constants are numbers, every method is a spy returning a truthy handle unless overridden. */
function fakeGl(overrides: Record<string, Mock> = {}) {
  const spies: Record<string, Mock> = { ...overrides };
  const gl = new Proxy({}, {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      if (/^[A-Z0-9_]+$/.test(prop)) return 1;
      spies[prop] ??= vi.fn(() => ({}));
      return spies[prop];
    },
  });
  return { gl, spies };
}

function fake2d() {
  const data = new Uint8ClampedArray(TEXTURE * TEXTURE * 4);
  for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) data[(y * TEXTURE + x) * 4 + 3] = 255;
  return { setTransform: vi.fn(), fill: vi.fn(), fillStyle: "", getImageData: () => ({ data }) };
}

function stubContexts(webgl2: unknown) {
  const context2d = fake2d();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((type: string) =>
    type === "webgl2" ? webgl2 : context2d) as typeof HTMLCanvasElement.prototype.getContext);
  vi.stubGlobal("Path2D", class { constructor(public path: string) {} });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("LiquidMetalCanvas", () => {
  it("reports itself unavailable without a WebGL2 context", () => {
    stubContexts(null);
    const onUnavailable = vi.fn();
    render(<LiquidMetalCanvas size={34} animate={false} onUnavailable={onUnavailable} />);

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it("reports itself unavailable when the shader does not compile", () => {
    const { gl } = fakeGl({ getShaderParameter: vi.fn(() => false) });
    stubContexts(gl);
    const onUnavailable = vi.fn();
    render(<LiquidMetalCanvas size={34} textureSize={TEXTURE} iterations={2} animate onUnavailable={onUnavailable} />);

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it("reports itself unavailable when the program does not link", () => {
    const { gl } = fakeGl({ getProgramParameter: vi.fn(() => false) });
    stubContexts(gl);
    const onUnavailable = vi.fn();
    render(<LiquidMetalCanvas size={34} textureSize={TEXTURE} iterations={2} animate onUnavailable={onUnavailable} />);

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it("draws one still frame and starts no animation loop with reduced motion", () => {
    const { gl, spies } = fakeGl();
    stubContexts(gl);
    const raf = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", raf);
    vi.stubGlobal("devicePixelRatio", 3);
    const { container } = render(<LiquidMetalCanvas size={34} textureSize={TEXTURE} iterations={2} animate={false} />);

    expect(spies.drawArrays).toHaveBeenCalledTimes(1);
    expect(spies.texImage2D).toHaveBeenCalledTimes(1);
    expect(raf).not.toHaveBeenCalled();
    // Backing store follows the device pixel ratio, capped at 2.
    expect(container.querySelector("canvas")).toHaveProperty("width", 68);
  });

  it("stops after its play time and plays again while the link around it is pointed at or focused", () => {
    const { gl, spies } = fakeGl();
    stubContexts(gl);
    let frameCallback: FrameRequestCallback = () => undefined;
    const raf = vi.fn((callback: FrameRequestCallback) => {
      frameCallback = callback;
      return 9;
    });
    vi.stubGlobal("requestAnimationFrame", raf);
    const t0 = performance.now();
    const { container } = render(
      <a href="/"><LiquidMetalCanvas size={34} textureSize={TEXTURE} iterations={2} animate playForMs={1000} /></a>,
    );
    expect(raf).toHaveBeenCalledTimes(1);

    act(() => frameCallback(t0 + 600));
    expect(raf).toHaveBeenCalledTimes(2);
    // Past its play time it draws the frame and asks for no more.
    act(() => frameCallback(t0 + 1300));
    expect(spies.drawArrays).toHaveBeenCalledTimes(3);
    expect(raf).toHaveBeenCalledTimes(2);

    const link = container.querySelector("a")!;
    fireEvent.pointerEnter(link);
    expect(raf).toHaveBeenCalledTimes(3);
    act(() => frameCallback(t0 + 2400));
    expect(raf).toHaveBeenCalledTimes(3);
    fireEvent.focusIn(link);
    expect(raf).toHaveBeenCalledTimes(4);
  });

  it("animates only while on screen and in a visible tab, and releases GL objects on unmount", () => {
    const { gl, spies } = fakeGl();
    stubContexts(gl);
    let frameCallback: FrameRequestCallback = () => undefined;
    const raf = vi.fn((callback: FrameRequestCallback) => {
      frameCallback = callback;
      return 7;
    });
    const cancel = vi.fn();
    let report: (entries: Array<{ isIntersecting: boolean }>) => void = () => undefined;
    vi.stubGlobal("requestAnimationFrame", raf);
    vi.stubGlobal("cancelAnimationFrame", cancel);
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: typeof report) {
        report = callback;
      }
      observe() {}
      disconnect() {}
    });

    const { unmount } = render(<LiquidMetalCanvas size={34} textureSize={TEXTURE} iterations={2} animate />);
    expect(raf).toHaveBeenCalledTimes(1);

    act(() => frameCallback(performance.now() + 16));
    expect(spies.drawArrays).toHaveBeenCalledTimes(2);

    act(() => report([{ isIntersecting: false }]));
    expect(cancel).toHaveBeenCalledWith(7);
    act(() => report([{ isIntersecting: true }]));
    expect(raf).toHaveBeenCalledTimes(3);

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    Reflect.deleteProperty(document, "hidden");
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(raf).toHaveBeenCalledTimes(4);

    unmount();
    expect(spies.deleteProgram).toHaveBeenCalledTimes(1);
    expect(spies.deleteTexture).toHaveBeenCalledTimes(1);
    expect(spies.deleteShader).toHaveBeenCalledTimes(2);
  });
});
