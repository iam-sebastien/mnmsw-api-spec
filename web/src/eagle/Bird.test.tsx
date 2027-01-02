import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMotion";
import { Bird, gazeAvailable } from "./Bird";
import { REACH } from "./gaze";

/** A stand-in for a WebGL2 context: it answers "yes" to every build step and records what the bird asks it to draw. */
function fakeGl() {
  const uniforms = new Map<string, number[]>();
  const log: string[] = [];
  const known: Record<string, unknown> = {
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    createShader: () => ({}),
    createProgram: () => ({}),
    createTexture: () => ({}),
    getUniformLocation: (_program: unknown, name: string) => ({ name }),
    uniform2f: (where: { name: string }, x: number, y: number) => uniforms.set(where.name, [x, y]),
    uniform1f: (where: { name: string }, value: number) => uniforms.set(where.name, [value]),
    drawArrays: () => log.push("draw"),
    deleteProgram: () => log.push("deleteProgram"),
    deleteTexture: () => log.push("deleteTexture"),
    getExtension: () => null,
  };
  const gl = new Proxy(known, {
    // GL constants (COMPILE_STATUS, TEXTURE_2D, ...) are numbers; every other call does nothing.
    get: (target, key) => (key in target ? target[key as string] : /^[A-Z0-9_]+$/.test(String(key)) ? 1 : () => undefined),
  });
  return { gl, uniforms, log, draws: () => log.filter((entry) => entry === "draw").length };
}

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
let gpu: ReturnType<typeof fakeGl>;
let getContext: ReturnType<typeof vi.spyOn>;

const move = (x: number, y: number, pointerType?: string) => {
  const event = new MouseEvent("pointermove", { clientX: x, clientY: y });
  if (pointerType) Object.defineProperty(event, "pointerType", { value: pointerType });
  act(() => {
    window.dispatchEvent(event);
  });
};
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const canvasOf = (container: HTMLElement) => container.querySelector("canvas") as HTMLCanvasElement;
const pictureOf = (container: HTMLElement) => container.querySelector("img") as HTMLImageElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  gpu = fakeGl();
  vi.stubGlobal("WebGL2RenderingContext", class {});
  getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => gpu.gl) as never);
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: 1000,
    bottom: 1237,
    width: 1000,
    height: 1237,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  // jsdom never loads pictures; say this one has, at the size the photograph is.
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(2580);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "deviceMemory");
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
});

describe("the eagle follows the pointer", () => {
  it("shows the plain picture, and nothing else, until a pointer moves", () => {
    const { container } = render(<Bird active cover={1} />);
    wait(500);

    expect(getContext).toHaveBeenCalledWith("webgl2", expect.anything());
    expect(canvasOf(container).style.opacity).toBe("0");
    expect(pictureOf(container)).toHaveAttribute("src", "/assets/eagle.webp");
    expect(pictureOf(container).style.visibility).toBe("visible");
    // Drawn once, at rest, so the first move starts from the photograph as it is.
    expect(gpu.draws()).toBe(1);
    expect(gpu.uniforms.get("uHead")).toEqual([0, 0]);
  });

  it("turns the head and the pupil toward a pointer at the lower right, and shows the surface", () => {
    const { container } = render(<Bird active cover={1} />);
    wait(500);

    move(900, 1200);
    wait(3000);

    expect(canvasOf(container).style.opacity).toBe("1");
    const [headX, headY] = gpu.uniforms.get("uHead") ?? [];
    const [eyeX, eyeY] = gpu.uniforms.get("uEye") ?? [];
    expect(headX).toBeGreaterThan(REACH.headX * 0.9);
    expect(headY).toBeGreaterThan(REACH.headY * 0.9);
    expect(eyeX).toBeGreaterThan(REACH.eyeX * 0.9);
    expect(eyeY).toBeGreaterThan(REACH.eyeY * 0.9);
    expect(gpu.uniforms.get("uRoll")?.[0]).toBeGreaterThan(0);
  });

  it("moves the eyes before the head", () => {
    render(<Bird active cover={1} />);
    wait(500);

    move(900, 300);
    wait(100);

    const eyes = (gpu.uniforms.get("uEye")?.[0] ?? 0) / REACH.eyeX;
    const head = (gpu.uniforms.get("uHead")?.[0] ?? 0) / REACH.headX;
    expect(eyes).toBeGreaterThan(head);
  });

  it("takes the plain picture away once the surface has faded in over it, so the old head does not show behind the new one", () => {
    const { container } = render(<Bird active cover={1} />);
    wait(500);
    move(900, 300);

    expect(pictureOf(container).style.visibility).toBe("visible");
    wait(400);
    expect(pictureOf(container).style.visibility).toBe("hidden");
  });

  it("stops drawing once the head has settled, and goes back to the photograph when the pointer leaves", () => {
    render(<Bird active cover={1} />);
    wait(500);
    move(900, 1200);
    wait(3000);

    const settled = gpu.draws();
    wait(1000);
    expect(gpu.draws()).toBe(settled);

    act(() => {
      document.documentElement.dispatchEvent(new Event("pointerleave"));
    });
    wait(3000);
    expect(gpu.uniforms.get("uHead")).toEqual([0, 0]);
    expect(gpu.uniforms.get("uEye")).toEqual([0, 0]);
    expect(gpu.uniforms.get("uRoll")).toEqual([0]);

    const home = gpu.draws();
    wait(1000);
    expect(gpu.draws()).toBe(home);
  });

  it("ignores a finger: touch has no pointer to follow", () => {
    const { container } = render(<Bird active cover={1} />);
    wait(500);
    const before = gpu.draws();

    move(900, 1200, "touch");
    wait(1000);

    expect(gpu.draws()).toBe(before);
    expect(canvasOf(container).style.opacity).toBe("0");
  });
});

describe("when it cannot, or should not", () => {
  it("does nothing while the scene is not showing, or for a visitor who asked for less motion", () => {
    const { container } = render(<Bird active={false} cover={1} />);
    wait(500);
    move(900, 1200);
    wait(1000);

    expect(getContext).not.toHaveBeenCalled();
    expect(canvasOf(container).style.opacity).toBe("0");
    expect(pictureOf(container).style.visibility).toBe("visible");
    // And the bird does not float either.
    expect(container.firstElementChild).not.toHaveClass("eh-float");
  });

  it("floats once the scene is showing", () => {
    const { container } = render(<Bird active cover={1} />);
    expect(container.firstElementChild).toHaveClass("eh-float");
  });

  it("keeps the plain picture when the browser will not give a WebGL2 surface", () => {
    getContext.mockImplementation((() => null) as never);
    const { container } = render(<Bird active cover={1} />);
    wait(500);
    move(900, 1200);
    wait(1000);

    expect(canvasOf(container).style.opacity).toBe("0");
    expect(pictureOf(container).style.visibility).toBe("visible");
  });

  it("goes back to the plain picture if the GPU takes the surface away", () => {
    const { container } = render(<Bird active cover={1} />);
    wait(500);
    move(900, 300);
    wait(500);
    expect(pictureOf(container).style.visibility).toBe("hidden");

    act(() => {
      canvasOf(container).dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });

    expect(canvasOf(container).style.opacity).toBe("0");
    expect(pictureOf(container).style.visibility).toBe("visible");
  });

  it("gives the GPU its memory back when the page goes", () => {
    const { unmount } = render(<Bird active cover={1} />);
    wait(500);
    unmount();

    expect(gpu.log).toEqual(expect.arrayContaining(["deleteProgram", "deleteTexture"]));
  });
});

describe("whether this browser can do it", () => {
  const withMedia = (matches: (query: string) => boolean) =>
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({ matches: matches(query), media: query, addEventListener: () => {}, removeEventListener: () => {} }),
    });

  it("can on a desktop with WebGL2", () => {
    withMedia(() => false);
    expect(gazeAvailable()).toBe(true);
  });

  it("cannot without WebGL2", () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    expect(gazeAvailable()).toBe(false);
  });

  it("does not on a phone: no pointer, and the picture is the memory it can spare", () => {
    withMedia((query) => query === PHONE_QUERY);
    expect(gazeAvailable()).toBe(false);
  });

  it("does not on a device that reports little memory", () => {
    withMedia(() => false);
    Object.defineProperty(navigator, "deviceMemory", { configurable: true, value: 2 });
    expect(gazeAvailable()).toBe(false);
  });
});
