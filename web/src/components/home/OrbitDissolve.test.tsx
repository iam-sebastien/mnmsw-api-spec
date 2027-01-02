import { act, fireEvent, render } from "@testing-library/react";
import { useEffect, type MutableRefObject } from "react";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HoverPointer } from "./orbitBrush";

type Frame = (state: Record<string, unknown>, delta: number) => void;
const fiber = vi.hoisted(() => ({
  frames: new Set<Frame>(),
  state: {} as Record<string, unknown>,
  acquire: vi.fn(),
  release: vi.fn(),
}));

vi.mock("@react-three/fiber", async () => {
  const { useLayoutEffect, useRef } = await import("react");
  return {
    useFrame: (callback: Frame) => {
      const latest = useRef(callback);
      useLayoutEffect(() => { latest.current = callback; });
      useEffect(() => {
        const run: Frame = (state, delta) => latest.current(state, delta);
        fiber.frames.add(run);
        return () => { fiber.frames.delete(run); };
      }, []);
    },
    useThree: (select: (state: Record<string, unknown>) => unknown) => select(fiber.state),
  };
});

// The real grains, counted: the buffer must be taken once, on the first hit, and given back once.
vi.mock("./orbitBrush", async (importOriginal) => {
  const real = await importOriginal<typeof import("./orbitBrush")>();
  return {
    ...real,
    acquireGrains: () => { fiber.acquire(); return real.acquireGrains(); },
    releaseGrains: () => { fiber.release(); real.releaseGrains(); },
  };
});

import { Dissolve, useHoverPointer } from "./OrbitDissolve";

function Probe({ enabled, report }: { enabled: boolean; report: (pointer: HoverPointer) => void }) {
  const pointer = useHoverPointer(enabled);
  useEffect(() => { report(pointer.current); }, [report, pointer]);
  return <a href="/somewhere" data-testid="link">link</a>;
}

function setupHover(enabled = true) {
  let latest: HoverPointer | null = null;
  const report = (pointer: HoverPointer) => { latest = pointer; };
  const view = render(<><Probe enabled={enabled} report={report} /><div data-testid="page" /><div className="orbit-preview"><span data-testid="panel" /></div></>);
  return { ...view, pointer: () => latest! };
}

const move = (target: Element | Window, init: PointerEventInit = {}) =>
  fireEvent(target, new PointerEvent("pointermove", { bubbles: true, clientX: 120, clientY: 80, pointerType: "mouse", buttons: 0, ...init }));

describe("the hover pointer", () => {
  it("is not active until a mouse moves over something that is not a control", () => {
    const { pointer, getByTestId } = setupHover();
    expect(pointer().active).toBe(false);

    move(getByTestId("page"));
    expect(pointer()).toEqual({ x: 120, y: 80, active: true });
  });

  it("follows the pointer and also works for a pen", () => {
    const { pointer, getByTestId } = setupHover();
    move(getByTestId("page"), { clientX: 10, clientY: 20, pointerType: "pen" });
    move(getByTestId("page"), { clientX: 30, clientY: 40, pointerType: "pen" });
    expect(pointer()).toEqual({ x: 30, y: 40, active: true });
  });

  it("does not brush while pressing, because that is a drag to turn the orbit", () => {
    const { pointer, getByTestId } = setupHover();
    move(getByTestId("page"));
    expect(pointer().active).toBe(true);

    fireEvent.pointerDown(getByTestId("page"), { pointerType: "mouse", buttons: 1 });
    expect(pointer().active).toBe(false);
    move(getByTestId("page"), { buttons: 1 });
    expect(pointer().active).toBe(false);

    move(getByTestId("page"), { buttons: 0 });
    expect(pointer().active).toBe(true);
  });

  it("ignores touch, and lets go if a touch follows a mouse", () => {
    const { pointer, getByTestId } = setupHover();
    move(getByTestId("page"), { pointerType: "touch" });
    expect(pointer().active).toBe(false);

    move(getByTestId("page"));
    expect(pointer().active).toBe(true);
    move(getByTestId("page"), { pointerType: "touch" });
    expect(pointer().active).toBe(false);
  });

  it("leaves links, buttons and the preview panel to the page", () => {
    const { pointer, getByTestId } = setupHover();
    move(getByTestId("link"));
    expect(pointer().active).toBe(false);
    move(getByTestId("panel"));
    expect(pointer().active).toBe(false);
    move(getByTestId("page"));
    expect(pointer().active).toBe(true);
  });

  it("lets go on cancel, blur, and leaving the window, but not when moving between elements", () => {
    const { pointer, getByTestId } = setupHover();
    const hover = () => move(getByTestId("page"));

    hover();
    fireEvent(window, new PointerEvent("pointercancel"));
    expect(pointer().active).toBe(false);

    hover();
    fireEvent.blur(window);
    expect(pointer().active).toBe(false);

    hover();
    fireEvent.mouseOut(document.body, { relatedTarget: getByTestId("link") });
    expect(pointer().active).toBe(true);
    fireEvent.mouseOut(document.body, { relatedTarget: null });
    expect(pointer().active).toBe(false);
  });

  it("does nothing when disabled, and stops listening when it is unmounted", () => {
    const off = setupHover(false);
    move(off.getByTestId("page"));
    expect(off.pointer().active).toBe(false);
    off.unmount();

    const on = setupHover();
    const pointer = on.pointer();
    move(on.getByTestId("page"));
    expect(pointer.active).toBe(true);
    on.unmount();
    expect(pointer.active).toBe(false);
    move(window, { clientX: 999 });
    expect(pointer.x).toBe(120);
  });

  it("lets go when it is switched off, as when reduced motion is turned on", () => {
    let latest: HoverPointer | null = null;
    const report = (pointer: HoverPointer) => { latest = pointer; };
    const view = render(<Probe enabled report={report} />);
    move(view.getByTestId("link").parentElement!);
    expect(latest!.active).toBe(true);

    view.rerender(<Probe enabled={false} report={report} />);
    expect(latest!.active).toBe(false);
  });
});

// A 800×600 canvas and a unit sphere at the origin seen from 5 away.
const RECT = { left: 100, top: 50, width: 800, height: 600, right: 900, bottom: 650, x: 100, y: 50, toJSON: () => ({}) };
const SIZE = { width: 800, height: 600 };

function setupDissolve({ focus = 1, reducedPixelRatio = 1, renderer = true, mounted = true } = {}) {
  const camera = new THREE.PerspectiveCamera(34, 800 / 600, 0.1, 100);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32));
  mesh.updateMatrixWorld();

  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => RECT as DOMRect;
  fiber.state = renderer ? { gl: { domElement: canvas, getPixelRatio: () => reducedPixelRatio } } : {};

  const solidUniforms = {
    uBrush: { value: new THREE.Vector3(0, 9, 0) },
    uBrushRadius: { value: 0.34 },
    uExposure: { value: 0 },
    uTime: { value: 12.5 },
  };
  const surface = { current: mounted ? mesh : null } as { current: THREE.Mesh | null };
  const material = { current: { uniforms: solidUniforms } } as unknown as { current: THREE.ShaderMaterial | null };
  const focusRef = { current: focus };
  const hover: MutableRefObject<HoverPointer> = { current: { x: RECT.left + 400, y: RECT.top + 300, active: true } };

  const view = render(
    <Dissolve surface={surface} material={material} uniforms={solidUniforms} focus={focusRef} hover={hover} />,
  );
  const frame = (count = 1, delta = 1 / 60) => act(() => {
    for (let i = 0; i < count; i += 1) for (const run of [...fiber.frames]) run({ camera, size: SIZE }, delta);
  });
  // With no GPU the grain material is a DOM stand-in; give it the uniforms a real one would have.
  const grainUniforms = () => {
    const element = view.container.querySelector("shaderMaterial") as (HTMLElement & { uniforms?: Record<string, { value: unknown }> }) | null;
    if (element && !element.uniforms) {
      element.uniforms = {
        uBrush: { value: new THREE.Vector3(0, 9, 0) }, uExposure: { value: 0 }, uScale: { value: 400 },
        uPixelRatio: { value: 1 }, uTime: { value: 0 },
      };
    }
    return element?.uniforms;
  };
  return { ...view, frame, hover, focusRef, solidUniforms, mesh, camera, grainUniforms, canvas };
}

beforeEach(() => {
  fiber.frames.clear();
  fiber.acquire.mockClear();
  fiber.release.mockClear();
});

afterEach(() => {
  fiber.state = {};
});

describe("the dissolve", () => {
  it("builds nothing until the pointer hits the body", () => {
    const { container, frame, hover, solidUniforms } = setupDissolve();
    hover.current.active = false;
    frame(10);

    expect(fiber.acquire).not.toHaveBeenCalled();
    expect(container.querySelector("points")).toBeNull();
    expect(solidUniforms.uExposure.value).toBe(0);
  });

  it("erodes under the pointer: the brush lands where the pointer meets the body, in the body's own space", () => {
    const { container, frame, solidUniforms } = setupDissolve();
    frame(1);

    expect(fiber.acquire).toHaveBeenCalledOnce();
    expect(solidUniforms.uExposure.value).toBeGreaterThan(0);
    // The pointer is on the middle of the canvas, so the hit is the front pole: (0, 0, 1).
    expect(solidUniforms.uBrush.value.x).toBeCloseTo(0, 1);
    expect(solidUniforms.uBrush.value.y).toBeCloseTo(0, 1);
    expect(solidUniforms.uBrush.value.z).toBeCloseTo(1, 1);

    frame(1);
    expect(container.querySelector("points")).not.toBeNull();
  });

  it("takes the grain buffer once however long the pointer stays", () => {
    const { frame } = setupDissolve();
    frame(120);
    expect(fiber.acquire).toHaveBeenCalledOnce();
  });

  it("reaches full exposure on a long hover", () => {
    const { frame, solidUniforms } = setupDissolve();
    frame(300);
    expect(solidUniforms.uExposure.value).toBeGreaterThan(0.999);
  });

  it("hits where the pointer is, not where it was: it follows a moving body under a still pointer", () => {
    const { frame, solidUniforms, mesh } = setupDissolve();
    frame(240);
    expect(solidUniforms.uBrush.value.z).toBeCloseTo(1, 1);

    // Turn the body a quarter turn about y; the same point of the screen now meets what was its side.
    mesh.rotation.y = Math.PI / 2;
    frame(240);
    expect(solidUniforms.uBrush.value.x).toBeCloseTo(-1, 1);
    expect(solidUniforms.uBrush.value.z).toBeCloseTo(0, 1);
  });

  it("lets the grains and the solid agree on the brush and exposure", () => {
    const { frame, solidUniforms, grainUniforms } = setupDissolve({ reducedPixelRatio: 2 });
    frame(2);
    const grains = grainUniforms()!;
    expect(grains).toBeDefined();

    frame(30);
    expect(grains.uExposure.value).toBe(solidUniforms.uExposure.value);
    expect((grains.uBrush.value as THREE.Vector3).toArray()).toEqual(solidUniforms.uBrush.value.toArray());
    expect(grains.uScale.value).toBe(300);
    expect(grains.uPixelRatio.value).toBe(2);
    expect(grains.uTime.value).toBe(12.5);
  });

  it("releases and rebuilds the surface once the pointer leaves, ending at exactly zero", () => {
    const { container, frame, hover, solidUniforms, grainUniforms } = setupDissolve();
    frame(3);
    const grains = grainUniforms()!;
    frame(60);
    expect(solidUniforms.uExposure.value).toBeGreaterThan(0.9);

    hover.current.active = false;
    frame(1);
    expect(solidUniforms.uExposure.value).toBeLessThan(1);
    expect(solidUniforms.uExposure.value).toBeGreaterThan(0.9);

    frame(600);
    expect(solidUniforms.uExposure.value).toBe(0);
    expect(grains.uExposure.value).toBe(0);
    // The grains stay mounted for the next visit, but hold nothing in view.
    expect(container.querySelector("points")).not.toBeNull();
  });

  it("does nothing when the pointer misses the body, is outside the canvas, or the body is not at the front", () => {
    const miss = setupDissolve();
    // The corner of the canvas looks past the sphere.
    miss.hover.current.x = RECT.left + 20;
    miss.hover.current.y = RECT.top + 20;
    miss.frame(30);
    expect(miss.solidUniforms.uExposure.value).toBe(0);
    miss.unmount();

    const outside = setupDissolve();
    outside.hover.current.x = RECT.left - 5;
    outside.frame(30);
    expect(outside.solidUniforms.uExposure.value).toBe(0);
    outside.hover.current.x = RECT.left + 400;
    outside.hover.current.y = RECT.bottom + 5;
    outside.frame(30);
    expect(outside.solidUniforms.uExposure.value).toBe(0);
    outside.unmount();

    const behind = setupDissolve({ focus: 0.3 });
    behind.frame(30);
    expect(behind.solidUniforms.uExposure.value).toBe(0);
    expect(fiber.acquire).not.toHaveBeenCalled();
  });

  it("ignores a canvas with no size", () => {
    const { frame, canvas, solidUniforms } = setupDissolve();
    canvas.getBoundingClientRect = () => ({ ...RECT, width: 0, height: 0 }) as DOMRect;
    frame(30);
    expect(solidUniforms.uExposure.value).toBe(0);
  });

  it("does nothing without a renderer, or before the body's mesh has mounted", () => {
    const noRenderer = setupDissolve({ renderer: false });
    noRenderer.frame(30);
    expect(noRenderer.solidUniforms.uExposure.value).toBe(0);
    noRenderer.unmount();

    const noMesh = setupDissolve({ mounted: false });
    noMesh.frame(30);
    expect(noMesh.solidUniforms.uExposure.value).toBe(0);
    expect(fiber.acquire).not.toHaveBeenCalled();
  });

  it("gives the grain buffer back once when the body goes", () => {
    const { frame, unmount } = setupDissolve();
    frame(3);
    expect(fiber.acquire).toHaveBeenCalledOnce();
    expect(fiber.release).not.toHaveBeenCalled();

    unmount();
    expect(fiber.release).toHaveBeenCalledOnce();
  });

  it("gives back nothing when it never built anything", () => {
    const { frame, hover, unmount } = setupDissolve();
    hover.current.active = false;
    frame(10);
    unmount();
    expect(fiber.release).not.toHaveBeenCalled();
  });
});
