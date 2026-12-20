import { act, render } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import * as THREE from "three";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LAYERS } from "@/content/layers";
import { LAYER_LOOKS } from "./layerLooks";

type Frame = (state: Record<string, unknown>, delta: number) => void;
const fiber = vi.hoisted(() => ({ frames: new Set<Frame>(), invalidate: vi.fn() }));

vi.mock("@react-three/fiber", async () => {
  const { useLayoutEffect, useRef } = await import("react");
  return {
    // Like R3F: one subscription per component, always calling the latest callback.
    useFrame: (callback: Frame) => {
      const latest = useRef(callback);
      useLayoutEffect(() => { latest.current = callback; });
      useEffect(() => {
        const run: Frame = (state, delta) => latest.current(state, delta);
        fiber.frames.add(run);
        return () => { fiber.frames.delete(run); };
      }, []);
    },
    useThree: (select: (state: { invalidate: () => void }) => unknown) => select({ invalidate: fiber.invalidate }),
    Canvas: ({ children, className, frameloop, onCreated }: { children: ReactNode; className?: string; frameloop?: string; onCreated?: () => void }) => {
      useEffect(() => onCreated?.(), [onCreated]);
      return <div data-testid="r3f-canvas" className={className} data-frameloop={frameloop}>{children}</div>;
    },
  };
});

import OrbitScene from "./OrbitScene";

// Without a WebGL renderer the scene's objects are DOM stand-ins; give them the Object3D fields the frame loop uses.
const objects = new WeakMap<Element, THREE.Object3D>();
const object = (element: Element) => {
  if (!objects.has(element)) objects.set(element, new THREE.Object3D());
  return objects.get(element)!;
};
const FIELDS = ["position", "rotation", "scale", "userData"] as const;

beforeAll(() => {
  for (const field of FIELDS) {
    Object.defineProperty(HTMLUnknownElement.prototype, field, { configurable: true, get() { return object(this)[field]; } });
  }
});

afterAll(() => {
  for (const field of FIELDS) delete (HTMLUnknownElement.prototype as unknown as Record<string, unknown>)[field];
});

beforeEach(() => {
  fiber.frames.clear();
  fiber.invalidate.mockClear();
});

const looks = LAYERS.map((layer) => LAYER_LOOKS[layer.id]);

function renderScene(props: Partial<Parameters<typeof OrbitScene>[0]> = {}) {
  const onReady = vi.fn();
  const view = render(
    <OrbitScene looks={looks} position={0} drag={0} running reducedMotion={false} onReady={onReady} {...props} />,
  );
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 240);
  camera.position.set(0, 0.4, 9.5);
  const tick = (elapsedTime: number, size = { width: 1440, height: 820 }) => act(() => {
    for (const frame of [...fiber.frames]) frame({ clock: { elapsedTime }, pointer: new THREE.Vector2(), camera, size }, 1 / 60);
  });
  const bodies = () => [...view.container.querySelectorAll("[data-testid='r3f-canvas'] > group")].map((element) => object(element));
  return { ...view, onReady, camera, tick, bodies };
}

describe("orbit scene", () => {
  it("draws six bodies with their accents and a starfield, and reports when it is ready", () => {
    const { container, getByTestId, onReady, bodies } = renderScene();

    expect(getByTestId("r3f-canvas")).toHaveAttribute("data-frameloop", "always");
    expect(onReady).toHaveBeenCalledOnce();
    expect(bodies()).toHaveLength(6);
    expect(container.querySelectorAll("shaderMaterial")).toHaveLength(12);
    expect(container.querySelectorAll("lineSegments")).toHaveLength(1);
    expect(container.querySelectorAll("points")).toHaveLength(2);
    expect(container.querySelectorAll("ringGeometry")).toHaveLength(4);
  });

  it("brings the selected layer to the front, to the right of the copy on wide screens", () => {
    const { tick, bodies, camera } = renderScene();
    tick(0);
    tick(10);

    const front = bodies()[0];
    expect(front.position.x).toBeCloseTo(1.9);
    expect(front.position.z).toBeCloseTo(0);
    expect(front.scale.x).toBeCloseTo(2.25);
    expect(front.userData.focus).toBe(1);
    expect(bodies()[3].scale.x).toBeCloseTo(0.4);
    expect(camera.position.z).toBeCloseTo(9.5);
  });

  it("turns the orbit over time towards a new position", () => {
    const { tick, bodies, rerender } = renderScene({ centred: true });
    tick(0);
    rerender(<OrbitScene looks={looks} position={1} drag={0} running reducedMotion={false} centred />);
    tick(1);
    tick(1.4);
    const halfway = bodies()[1].position.x;
    tick(3);

    expect(halfway).toBeGreaterThan(0);
    expect(bodies()[1].position.x).toBeCloseTo(0);
    expect(bodies()[1].scale.x).toBeCloseTo(2.25);
  });

  it("pulls the camera back on a narrow canvas so the neighbours stay in frame", () => {
    const { tick, camera } = renderScene({ centred: true });
    tick(1, { width: 375, height: 375 });
    expect(camera.position.z).toBeCloseTo(9.5 * 1.25);
    tick(2, { width: 200, height: 600 });
    expect(camera.position.z).toBeCloseTo(9.5 * 1.6);
  });

  it("jumps without travelling and renders on demand with reduced motion, and stops off screen", () => {
    const { tick, bodies, getByTestId, rerender } = renderScene({ reducedMotion: true });
    expect(getByTestId("r3f-canvas")).toHaveAttribute("data-frameloop", "demand");
    fiber.invalidate.mockClear();

    rerender(<OrbitScene looks={looks} position={2} drag={0} running reducedMotion />);
    expect(fiber.invalidate).toHaveBeenCalled();
    tick(0.1);
    expect(bodies()[2].position.x).toBeCloseTo(1.9);

    rerender(<OrbitScene looks={looks} position={2} drag={0} running={false} reducedMotion />);
    expect(getByTestId("r3f-canvas")).toHaveAttribute("data-frameloop", "never");
  });

  it("brushes the front body with one shared pointer listener, and not at all with reduced motion", () => {
    const add = vi.spyOn(window, "addEventListener");
    const listeners = (spy: typeof add) => spy.mock.calls.filter(([type]) => type === "pointermove");

    const calm = renderScene({ reducedMotion: true });
    expect(listeners(add)).toHaveLength(0);
    calm.unmount();

    add.mockClear();
    const live = renderScene();
    // Six bodies, one pointer: the listener belongs to the orbit, not to each body.
    expect(listeners(add)).toHaveLength(1);

    add.mockClear();
    live.rerender(<OrbitScene looks={looks} position={0} drag={0} running reducedMotion />);
    expect(listeners(add)).toHaveLength(0);
    add.mockRestore();
  });
});
