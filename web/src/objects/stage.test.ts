import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gl = vi.hoisted(() => ({ renders: [] as Array<{ scene: THREE.Scene }>, disposed: 0, lostForced: 0, throwOnCreate: false, canvas: null as null | HTMLCanvasElement }));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    toneMapping = 0;
    toneMappingExposure = 1;
    constructor() {
      if (gl.throwOnCreate) throw new Error("no context");
      gl.canvas = this.domElement;
    }
    setPixelRatio() {}
    setSize(width: number, height: number) {
      this.domElement.width = width;
      this.domElement.height = height;
    }
    render(scene: THREE.Scene) {
      gl.renders.push({ scene });
    }
    dispose() {
      gl.disposed += 1;
    }
    forceContextLoss() {
      gl.lostForced += 1;
    }
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

import { mountStage } from "./stage";

const frames: FrameRequestCallback[] = [];
let observed: Array<{ callback: IntersectionObserverCallback; targets: Element[]; disconnected: boolean }> = [];
let clock = 0;
const paint = { clearRect: vi.fn(), drawImage: vi.fn() };

/** A ledger with one row for each kind the stage knows, each with the canvas the page puts there. */
function ledger(hrefs = ["/kubernetes", "/ci-cd", "/devsecops", "/observability", "/live", "/kubernetes/restore-drill"]) {
  const list = document.createElement("ul");
  for (const href of hrefs) {
    const row = document.createElement("li");
    const link = document.createElement("a");
    link.href = href;
    const canvas = document.createElement("canvas");
    canvas.dataset.object = "x";
    link.append(canvas);
    row.append(link);
    list.append(row);
  }
  document.body.append(list);
  return { list, links: [...list.querySelectorAll("a")] };
}

const flush = (count = 1) => {
  for (let step = 0; step < count; step += 1) {
    const due = frames.splice(0);
    clock += 16;
    for (const callback of due) callback(clock);
  }
};
const show = (...targets: Element[]) => {
  const watcher = observed[0]!;
  watcher.callback(targets.map((target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry), {} as IntersectionObserver);
};
const hide = (target: Element) => observed[0]!.callback([{ target, isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
const move = (link: Element, clientX: number, pointerType = "mouse") => {
  const event = new Event("pointermove", { bubbles: true }) as Event & { clientX: number; pointerType: string };
  event.clientX = clientX;
  event.pointerType = pointerType;
  link.dispatchEvent(event);
};
const yaw = (render: { scene: THREE.Scene }) => render.scene.children.find((child) => child.type === "Group")!.rotation.y;

beforeEach(() => {
  frames.length = 0;
  observed = [];
  clock = 0;
  gl.renders = [];
  gl.disposed = 0;
  gl.lostForced = 0;
  gl.throwOnCreate = false;
  paint.clearRect.mockClear();
  paint.drawImage.mockClear();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => frames.splice(0));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      entry = { callback: undefined as unknown as IntersectionObserverCallback, targets: [] as Element[], disconnected: false };
      constructor(callback: IntersectionObserverCallback) {
        this.entry.callback = callback;
        observed.push(this.entry);
      }
      observe(target: Element) { this.entry.targets.push(target); }
      disconnect() { this.entry.disconnected = true; }
    },
  );
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(paint as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(88);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(76);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ left: 100, width: 800, top: 0, height: 90, right: 900, bottom: 90, x: 100, y: 0, toJSON: () => ({}) });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("drawing the objects", () => {
  it("draws only the rows that are on screen, once each, onto each row's own canvas", () => {
    const { list, links } = ledger();
    mountStage(list, { reduced: false, onLost: vi.fn() });
    expect(gl.renders).toHaveLength(0);

    show(links[0]!, links[1]!);
    flush();
    expect(gl.renders).toHaveLength(2);
    expect(paint.drawImage).toHaveBeenCalledTimes(2);
    expect(frames).toHaveLength(0); // nothing is moving, so nothing more is asked for
  });

  it("sizes the shared renderer to each canvas and copies at the canvas's own size", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    const surface = links[0]!.querySelector("canvas")!;
    expect([surface.width, surface.height]).toEqual([88, 76]);
  });

  it("leaves out a row whose page has no object, rather than drawing a wrong one", () => {
    const { list, links } = ledger(["/about", "/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(...links);
    flush();
    expect(gl.renders).toHaveLength(1);
  });

  it("does not draw a row that has scrolled away", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    hide(links[0]!);
    flush();
    move(links[0]!, 500);
    flush(5);
    expect(gl.renders.length).toBeLessThanOrEqual(2);
  });
});

describe("turning under the pointer", () => {
  it("turns the object while the pointer is over its row, and steers with where along the row it is", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    const resting = yaw(gl.renders.at(-1)!);

    move(links[0]!, 900); // the right-hand end of the row
    flush(30);
    const right = yaw(gl.renders.at(-1)!);
    expect(right).toBeGreaterThan(resting + 0.3);

    move(links[0]!, 100); // the left-hand end
    flush(60);
    const left = yaw(gl.renders.at(-1)!);
    expect(left).not.toBeCloseTo(right, 1);
    expect(frames.length).toBeGreaterThan(0); // still turning by itself while hovered
  });

  it("comes home when the pointer leaves, and then stops asking for frames", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    const resting = yaw(gl.renders.at(-1)!);
    move(links[0]!, 800);
    flush(40);
    links[0]!.dispatchEvent(new Event("pointerleave"));
    for (let step = 0; step < 400 && frames.length; step += 1) flush();
    expect(frames).toHaveLength(0);
    const home = yaw(gl.renders.at(-1)!);
    // Exactly home, not merely close: the last step of the way is drawn too.
    expect(Math.abs(Math.atan2(Math.sin(home - resting), Math.cos(home - resting)))).toBeLessThan(1e-9);
  });

  it("ignores a finger: a touch only follows the link", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    const drawn = gl.renders.length;
    move(links[0]!, 800, "touch");
    flush(10);
    expect(gl.renders).toHaveLength(drawn);
  });

  it("turns slowly by itself for a keyboard visitor while the row has focus, and goes home when it does not", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    const resting = yaw(gl.renders.at(-1)!);
    links[0]!.dispatchEvent(new Event("focusin", { bubbles: true }));
    flush(40);
    expect(yaw(gl.renders.at(-1)!)).toBeGreaterThan(resting);
    links[0]!.dispatchEvent(new Event("focusout", { bubbles: true }));
    for (let step = 0; step < 400 && frames.length; step += 1) flush();
    expect(frames).toHaveLength(0);
  });

  it("with reduced motion draws each object once in its composed pose and never turns it", () => {
    const { list, links } = ledger(["/live"]);
    mountStage(list, { reduced: true, onLost: vi.fn() });
    show(links[0]!);
    flush();
    const drawn = gl.renders.length;
    expect(drawn).toBe(1);
    move(links[0]!, 800);
    links[0]!.dispatchEvent(new Event("focusin", { bubbles: true }));
    flush(10);
    expect(gl.renders).toHaveLength(drawn);
  });
});

describe("putting it away", () => {
  it("lets go of everything, and no longer listens or draws", () => {
    const { list, links } = ledger(["/live"]);
    const dispose = mountStage(list, { reduced: false, onLost: vi.fn() });
    show(links[0]!);
    flush();
    dispose();
    expect(gl.disposed).toBe(1);
    expect(gl.lostForced).toBe(1);
    expect(observed[0]!.disconnected).toBe(true);
    const drawn = gl.renders.length;
    move(links[0]!, 700);
    flush(5);
    expect(gl.renders).toHaveLength(drawn);
  });

  it("tells the page when the browser takes the graphics context, and then stops", () => {
    const { list, links } = ledger(["/live"]);
    const onLost = vi.fn();
    mountStage(list, { reduced: false, onLost });
    show(links[0]!);
    const lost = new Event("webglcontextlost", { cancelable: true });
    gl.canvas!.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true); // otherwise the browser never offers it back
    expect(onLost).toHaveBeenCalledTimes(1);
    flush(3);
    expect(gl.renders).toHaveLength(0);
  });

  it("throws, for the page to fall back to plain rows, when there is no context to be had", () => {
    gl.throwOnCreate = true;
    const { list } = ledger(["/live"]);
    expect(() => mountStage(list, { reduced: false, onLost: vi.fn() })).toThrow();
  });
});
