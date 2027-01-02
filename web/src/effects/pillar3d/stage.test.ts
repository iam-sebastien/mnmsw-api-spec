import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fitDistance, TURN_STEP } from "./turntable";
import { OBJECTS } from "./objects";

interface Draw {
  /** The turntables that were switched on at the moment of the draw: their yaw and the pose of the model inside. */
  shown: Array<{ yaw: number; poseX: number; poseY: number }>;
  aspect: number;
  distance: number;
}
const fakes = vi.hoisted(() => ({ renderers: [] as Array<Record<string, any>>, draws: [] as Draw[] }));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    toneMapping = 0;
    setPixelRatio = vi.fn();
    setClearColor = vi.fn();
    setSize = vi.fn();
    render = vi.fn((scene: any, camera: any) => {
      const shown = scene.children.filter((child: any) => child.isGroup && child.visible);
      fakes.draws.push({
        shown: shown.map((group: any) => ({ yaw: group.rotation.y, poseX: group.children[0].rotation.x, poseY: group.children[0].rotation.y })),
        aspect: camera.aspect,
        distance: camera.position.z,
      });
    });
    dispose = vi.fn();
    forceContextLoss = vi.fn();
    constructor() {
      fakes.renderers.push(this as unknown as Record<string, any>);
    }
  }
  class FakeGenerator {
    fromScene = vi.fn(() => ({ texture: {}, dispose: vi.fn() }));
    dispose = vi.fn();
  }
  return { ...actual, WebGLRenderer: FakeRenderer, PMREMGenerator: FakeGenerator };
});

import { createPillarStage } from "./stage";

const frames: FrameRequestCallback[] = [];
let now = 0;
/** Runs scheduled frames, 16 ms apart, until there are none left or `max` have run. Returns how many ran. */
function pump(max = 600) {
  let ran = 0;
  while (frames.length && ran < max) {
    now += 16;
    frames.shift()?.(now);
    ran += 1;
  }
  return ran;
}

class FakeObserver {
  static instances: FakeObserver[] = [];
  observed = new Set<Element>();
  disconnect = vi.fn();
  constructor(public callback: (entries: Array<Record<string, unknown>>) => void) {
    FakeObserver.instances.push(this);
  }
  observe(target: Element) { this.observed.add(target); }
  unobserve(target: Element) { this.observed.delete(target); }
}
class FakeIntersection extends FakeObserver {}
class FakeResize extends FakeObserver {}
const observer = <T extends typeof FakeObserver>(kind: T) => FakeObserver.instances.find((item) => item instanceof kind)!;
const see = (canvas: Element, isIntersecting: boolean) =>
  observer(FakeIntersection).callback([{ target: canvas, isIntersecting }]);

const context = { clearRect: vi.fn(), drawImage: vi.fn() };
const renderer = () => fakes.renderers.at(-1)!;
const lastDraw = () => fakes.draws.at(-1)!;

function mountCard(size = { width: 200, height: 160 }) {
  const card = document.createElement("li");
  const canvas = document.createElement("canvas");
  card.append(canvas);
  document.body.append(card);
  const rect = { left: 0, top: 0, ...size, right: size.width, bottom: size.height, x: 0, y: 0, toJSON: () => ({}) };
  const bounds = vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(rect as DOMRect);
  return { card, canvas, bounds };
}

function point(target: Element, type: string, clientX: number, pointerType = "mouse") {
  const event = new MouseEvent(type, { clientX, bubbles: false });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  target.dispatchEvent(event);
}

beforeEach(() => {
  frames.length = 0;
  now = 0;
  fakes.renderers.length = 0;
  fakes.draws.length = 0;
  FakeObserver.instances.length = 0;
  context.clearRect.mockClear();
  context.drawImage.mockClear();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal("IntersectionObserver", FakeIntersection);
  vi.stubGlobal("ResizeObserver", FakeResize);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as RenderingContext);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("pillar stage", () => {
  it("draws a visible card once, copies it across at the card's own size, and then stops asking for frames", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("dial", card, canvas);
    see(canvas, true);

    expect(pump()).toBe(1);
    expect(renderer().render).toHaveBeenCalledTimes(1);
    expect(renderer().setSize).toHaveBeenCalledWith(200, 160, false);
    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(160);
    expect(context.drawImage).toHaveBeenCalledWith(renderer().domElement, 0, 0, 200, 160);
    expect(frames).toHaveLength(0);
    stage.dispose();
  });

  it("frames the object by the card's shape, so a narrow card sits further back", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const wide = mountCard({ width: 240, height: 160 });
    const narrow = mountCard({ width: 100, height: 160 });
    stage.register("helm", wide.card, wide.canvas);
    stage.register("helm", narrow.card, narrow.canvas);
    see(wide.canvas, true);
    see(narrow.canvas, true);
    pump();

    const [wideDraw, narrowDraw] = fakes.draws;
    expect(wideDraw.aspect).toBeCloseTo(1.5);
    expect(narrowDraw.aspect).toBeCloseTo(0.625);
    expect(wideDraw.distance).toBeCloseTo(fitDistance(OBJECTS.helm.radius, 30, 1.5));
    expect(narrowDraw.distance).toBeGreaterThan(wideDraw.distance);
    stage.dispose();
  });

  it("limits the render resolution", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("padlock", card, canvas);

    expect(renderer().setPixelRatio).toHaveBeenCalledWith(2);
    expect(canvas.width).toBe(400);
    stage.dispose();
  });

  it("draws one card at a time with only its own object in the scene", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const first = mountCard();
    const second = mountCard();
    stage.register("helm", first.card, first.canvas);
    stage.register("padlock", second.card, second.canvas);
    see(first.canvas, true);
    see(second.canvas, true);
    pump();

    expect(fakes.draws).toHaveLength(2);
    expect(fakes.draws.map((draw) => draw.shown.length)).toEqual([1, 1]);
    expect(fakes.draws.map((draw) => draw.shown[0].poseY)).toEqual([OBJECTS.helm.pose.y, OBJECTS.padlock.pose.y]);
    stage.dispose();
  });

  it("skips a card that is off screen and draws it once it scrolls into view", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("container", card, canvas);

    see(canvas, false);
    pump();
    expect(renderer().render).not.toHaveBeenCalled();

    see(canvas, true);
    pump();
    expect(renderer().render).toHaveBeenCalledTimes(1);
    stage.dispose();
  });

  it("turns with the pointer, keeps turning while it rests on the card, and settles after it leaves", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("dial", card, canvas);
    see(canvas, true);
    pump();

    point(card, "pointerenter", 190);
    expect(pump(40)).toBe(40); // still going: a hovered object never rests
    const spun = lastDraw().shown[0].yaw;
    expect(spun).toBeGreaterThan(0.5);

    point(card, "pointermove", 190);
    pump(40);
    expect(lastDraw().shown[0].yaw).toBeGreaterThan(spun);

    point(card, "pointerleave", 0);
    expect(pump(2000)).toBeLessThan(2000);
    expect(frames).toHaveLength(0);
    const { yaw } = lastDraw().shown[0];
    expect(Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)))).toBeLessThan(0.01);
    stage.dispose();
  });

  it("maps the pointer's side of the artwork to the direction of the turn", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const left = mountCard();
    const right = mountCard();
    stage.register("helm", left.card, left.canvas);
    stage.register("padlock", right.card, right.canvas);
    see(left.canvas, true);
    see(right.canvas, true);
    pump();

    point(left.card, "pointermove", 0);
    point(right.card, "pointermove", 200);
    pump(6);
    const yawOf = (kind: "helm" | "padlock") =>
      [...fakes.draws].reverse().find((draw) => draw.shown[0].poseY === OBJECTS[kind].pose.y)?.shown[0].yaw ?? NaN;
    expect(yawOf("helm")).toBeLessThan(0);
    expect(yawOf("padlock")).toBeGreaterThan(0);
    stage.dispose();
  });

  it("ignores touch", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("dial", card, canvas);
    see(canvas, true);
    pump();
    renderer().render.mockClear();

    point(card, "pointermove", 150, "touch");
    expect(frames).toHaveLength(0);
    stage.dispose();
  });

  it("turns one step per press of the turn control, and settles", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("container", card, canvas);
    see(canvas, true);
    pump();

    stage.turn("container");
    expect(pump(2000)).toBeLessThan(2000);
    expect(lastDraw().shown[0].yaw).toBeCloseTo(TURN_STEP, 1);

    const drawn = fakes.draws.length;
    stage.turn("dial"); // no such card: nothing to turn
    pump();
    expect(fakes.draws).toHaveLength(drawn);
    stage.dispose();
  });

  describe("with reduced motion", () => {
    it("keeps the composed pose, ignores the pointer and applies a turn step at once", () => {
      const stage = createPillarStage({ reducedMotion: true });
      const { card, canvas } = mountCard();
      stage.register("helm", card, canvas);
      see(canvas, true);
      pump();
      expect(lastDraw().shown[0].yaw).toBe(0);
      expect(lastDraw().shown[0].poseX).toBe(OBJECTS.helm.pose.x);

      point(card, "pointerenter", 190);
      expect(frames).toHaveLength(0);

      stage.turn("helm");
      expect(pump()).toBe(1);
      expect(lastDraw().shown[0].yaw).toBeCloseTo(TURN_STEP);
      stage.dispose();
    });
  });

  it("measures again when a card is resized", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas, bounds } = mountCard();
    stage.register("dial", card, canvas);
    see(canvas, true);
    pump();

    bounds.mockReturnValue({ left: 0, top: 0, width: 300, height: 160 } as DOMRect);
    observer(FakeResize).callback([{ target: canvas }, { target: document.body }]);
    pump();

    expect(canvas.width).toBe(300);
    expect(lastDraw().aspect).toBeCloseTo(300 / 160);
    expect(renderer().setSize).toHaveBeenLastCalledWith(300, 160, false);
  });

  it("redraws everything after the GPU gives the context back", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("padlock", card, canvas);
    see(canvas, true);
    pump();
    renderer().render.mockClear();

    const lost = new Event("webglcontextlost", { cancelable: true });
    renderer().domElement.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);

    renderer().domElement.dispatchEvent(new Event("webglcontextrestored"));
    pump();
    expect(renderer().render).toHaveBeenCalledTimes(1);
    stage.dispose();
  });

  it("works without intersection and resize observers, treating every card as visible", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    vi.stubGlobal("ResizeObserver", undefined);
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("dial", card, canvas);

    pump();
    expect(renderer().render).toHaveBeenCalledTimes(1);
    stage.dispose();
  });

  it("registers nothing for a canvas that cannot give a 2D context", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();

    stage.register("dial", card, canvas)();
    expect(observer(FakeIntersection).observed.size).toBe(0);
    stage.dispose();
  });

  it("lets one card go without disturbing the others", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const kept = mountCard();
    const gone = mountCard();
    stage.register("helm", kept.card, kept.canvas);
    const unregister = stage.register("dial", gone.card, gone.canvas);
    see(kept.canvas, true);
    see(gone.canvas, true);
    pump();

    unregister();
    expect(observer(FakeIntersection).observed.has(gone.canvas)).toBe(false);
    renderer().render.mockClear();
    point(gone.card, "pointermove", 100);
    point(kept.card, "pointermove", 100);
    pump(3);

    expect(renderer().render).toHaveBeenCalled();
    stage.dispose();
  });

  it("releases the renderer, the observers and the listeners on dispose, once", () => {
    const stage = createPillarStage({ reducedMotion: false });
    const { card, canvas } = mountCard();
    stage.register("dial", card, canvas);
    see(canvas, true);
    point(card, "pointermove", 100);
    expect(frames.length).toBeGreaterThan(0);

    stage.dispose();
    stage.dispose();

    expect(cancelAnimationFrame).toHaveBeenCalled();
    expect(renderer().dispose).toHaveBeenCalledTimes(1);
    expect(renderer().forceContextLoss).toHaveBeenCalledTimes(1);
    expect(observer(FakeIntersection).disconnect).toHaveBeenCalled();
    expect(observer(FakeResize).disconnect).toHaveBeenCalled();

    frames.length = 0;
    point(card, "pointermove", 100);
    expect(frames).toHaveLength(0);
  });
});
