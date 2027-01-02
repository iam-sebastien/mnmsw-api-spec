import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  acquireGrains, BRUSH_RADIUS, createBrush, createHoverPointer, ease, EXPOSURE_DOWN, EXPOSURE_UP, GRAIN_COUNT,
  releaseGrains, sampleSurface, seeded, setUniform, stepBrush,
} from "./orbitBrush";

const FRAME = 1 / 60;

describe("easing", () => {
  it("moves a share of the remaining distance that grows with the step", () => {
    expect(ease(0, 1, 10, 0)).toBe(0);
    expect(ease(0, 1, 10, FRAME)).toBeCloseTo(1 - Math.exp(-10 * FRAME));
    expect(ease(0, 1, 10, 1)).toBeCloseTo(1, 4);
    expect(ease(1, 0, 10, 1)).toBeCloseTo(0, 4);
  });

  it("gives the same result in two half steps as in one whole step", () => {
    const whole = ease(0, 1, 7.5, 0.1);
    const halves = ease(ease(0, 1, 7.5, 0.05), 1, 7.5, 0.05);
    expect(halves).toBeCloseTo(whole, 10);
  });
});

describe("the brush", () => {
  it("starts away from the body with nothing exposed", () => {
    const brush = createBrush();
    expect(brush.exposure).toBe(0);
    expect(brush.position.length()).toBeGreaterThan(2);
  });

  it("lands on the first hit and starts to expose", () => {
    const brush = createBrush();
    const hit = new THREE.Vector3(0.3, 0.4, 0.8);
    stepBrush(brush, hit, FRAME);

    expect(brush.position.toArray()).toEqual(hit.toArray());
    expect(brush.exposure).toBeCloseTo(1 - Math.exp(-EXPOSURE_UP * FRAME));
  });

  it("follows a moving hit with a lag, and exposure never passes 1", () => {
    const brush = createBrush();
    stepBrush(brush, new THREE.Vector3(1, 0, 0), FRAME);
    stepBrush(brush, new THREE.Vector3(0, 1, 0), FRAME);

    expect(brush.position.x).toBeGreaterThan(0.5);
    expect(brush.position.y).toBeGreaterThan(0);
    expect(brush.position.y).toBeLessThan(0.5);

    for (let i = 0; i < 600; i += 1) stepBrush(brush, new THREE.Vector3(0, 1, 0), FRAME);
    expect(brush.exposure).toBeLessThanOrEqual(1);
    expect(brush.exposure).toBeGreaterThan(0.999);
    expect(brush.position.distanceTo(new THREE.Vector3(0, 1, 0))).toBeLessThan(1e-3);
  });

  it("falls more slowly than it rises, and reaches exactly zero once released", () => {
    expect(EXPOSURE_DOWN).toBeLessThan(EXPOSURE_UP);

    const brush = createBrush();
    for (let i = 0; i < 120; i += 1) stepBrush(brush, new THREE.Vector3(0, 0, 1), FRAME);
    const where = brush.position.clone();

    stepBrush(brush, null, FRAME);
    expect(brush.exposure).toBeGreaterThan(0.9);
    expect(brush.position.toArray()).toEqual(where.toArray());

    let steps = 0;
    while (brush.exposure > 0 && steps < 2000) {
      stepBrush(brush, null, FRAME);
      steps += 1;
    }
    expect(brush.exposure).toBe(0);
    expect(steps).toBeLessThan(600);
  });

  it("stays put with nothing exposed and no hit", () => {
    const brush = createBrush();
    const where = brush.position.clone();
    stepBrush(brush, null, FRAME);
    expect(brush.exposure).toBe(0);
    expect(brush.position.toArray()).toEqual(where.toArray());
  });

  it("jumps to a new hit after a full release instead of sliding in from the old place", () => {
    const brush = createBrush();
    for (let i = 0; i < 60; i += 1) stepBrush(brush, new THREE.Vector3(0, 0, 1), FRAME);
    for (let i = 0; i < 600; i += 1) stepBrush(brush, null, FRAME);
    stepBrush(brush, new THREE.Vector3(-1, 0, 0), FRAME);

    expect(brush.position.toArray()).toEqual([-1, 0, 0]);
  });

  it("clears about a third of the way across a body at most", () => {
    expect(BRUSH_RADIUS).toBeGreaterThan(0.2);
    expect(BRUSH_RADIUS).toBeLessThan(0.5);
  });
});

describe("small helpers", () => {
  it("writes a uniform in place", () => {
    const uniform = { value: 1 };
    setUniform(uniform, 5);
    expect(uniform.value).toBe(5);
  });

  it("makes an inactive hover pointer", () => {
    expect(createHoverPointer()).toEqual({ x: 0, y: 0, active: false });
  });

  it("repeats the same sequence for the same seed and differs for another", () => {
    const first = seeded(42);
    const again = seeded(42);
    const other = seeded(43);
    const a = Array.from({ length: 8 }, first);
    expect(Array.from({ length: 8 }, again)).toEqual(a);
    expect(Array.from({ length: 8 }, other)).not.toEqual(a);
    for (const value of a) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

/** A flat surface in the z=0 plane of two triangles: a 2×2 square's left part and a 0.5×2 sliver, area ratio 4 to 1. */
function twoTriangles(indexed: boolean): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  // Big triangle (area 2): (0,0) (2,0) (0,2). Small one (area 0.5): (3,0) (4,0) (3,1).
  const corners = [0, 0, 0, 2, 0, 0, 0, 2, 0, 3, 0, 0, 4, 0, 0, 3, 1, 0];
  const normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1];
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  if (indexed) geometry.setIndex([0, 1, 2, 3, 4, 5]);
  return geometry;
}

describe("sampling a surface", () => {
  it("puts samples on the triangles in proportion to their area", () => {
    const samples = sampleSurface(twoTriangles(true), 20000, seeded(7));

    let inBig = 0;
    for (let i = 0; i < 20000; i += 1) {
      const x = samples.position[i * 3];
      const y = samples.position[i * 3 + 1];
      const z = samples.position[i * 3 + 2];
      expect(z).toBe(0);
      if (x < 2.5) {
        inBig += 1;
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x + y).toBeLessThanOrEqual(2 + 1e-5);
      } else {
        expect(x).toBeGreaterThanOrEqual(3 - 1e-5);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x - 3 + y).toBeLessThanOrEqual(1 + 1e-5);
      }
    }
    expect(inBig / 20000).toBeGreaterThan(0.78);
    expect(inBig / 20000).toBeLessThan(0.82);
  });

  it("spreads evenly inside a triangle rather than bunching at a corner", () => {
    const samples = sampleSurface(twoTriangles(true), 20000, seeded(11));
    let nearOrigin = 0;
    let inBig = 0;
    for (let i = 0; i < 20000; i += 1) {
      const x = samples.position[i * 3];
      const y = samples.position[i * 3 + 1];
      if (x >= 2.5) continue;
      inBig += 1;
      // The corner region within 0.5 of the right-angle corner is (π/4)·0.25 of the 2.0 area, about 9.8%.
      if (Math.hypot(x, y) < 0.5) nearOrigin += 1;
    }
    expect(nearOrigin / inBig).toBeGreaterThan(0.085);
    expect(nearOrigin / inBig).toBeLessThan(0.112);
  });

  it("carries each triangle's normals and gives every sample four stable numbers", () => {
    const geometry = twoTriangles(true);
    const samples = sampleSurface(geometry, 500, seeded(3));
    const again = sampleSurface(geometry, 500, seeded(3));

    expect(samples.position).toHaveLength(1500);
    expect(samples.normal).toHaveLength(1500);
    expect(samples.seed).toHaveLength(2000);
    for (let i = 0; i < 500; i += 1) {
      const side = samples.position[i * 3] < 2.5 ? 1 : -1;
      expect(samples.normal[i * 3 + 2]).toBeCloseTo(side);
    }
    for (const value of samples.seed) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(Array.from(again.position)).toEqual(Array.from(samples.position));
    expect(Array.from(again.seed)).toEqual(Array.from(samples.seed));
  });

  it("reads a geometry with no index the same way", () => {
    const samples = sampleSurface(twoTriangles(false), 4000, seeded(5));
    let inBig = 0;
    for (let i = 0; i < 4000; i += 1) if (samples.position[i * 3] < 2.5) inBig += 1;
    expect(inBig / 4000).toBeGreaterThan(0.76);
    expect(inBig / 4000).toBeLessThan(0.84);
  });

  it("never picks a triangle with no area", () => {
    const geometry = new THREE.BufferGeometry();
    // A real triangle and a degenerate one (three equal points) far away; the degenerate one comes first and last.
    const corners = [9, 9, 9, 9, 9, 9, 9, 9, 9, 0, 0, 0, 1, 0, 0, 0, 1, 0, 9, 9, 9, 9, 9, 9, 9, 9, 9];
    const normals = new Array(27).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0));
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));

    const samples = sampleSurface(geometry, 3000, seeded(13));
    for (let i = 0; i < 3000; i += 1) expect(samples.position[i * 3]).toBeLessThanOrEqual(1);
  });

  it("covers a sphere: every sample on its surface, with an outward normal", () => {
    const sphere = new THREE.SphereGeometry(1, 48, 32);
    const samples = sampleSurface(sphere, 3000, seeded(17));
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    let minZ = 1;
    let maxZ = -1;
    for (let i = 0; i < 3000; i += 1) {
      point.fromArray(samples.position, i * 3);
      normal.fromArray(samples.normal, i * 3);
      expect(point.length()).toBeGreaterThan(0.99);
      expect(point.length()).toBeLessThanOrEqual(1 + 1e-5);
      expect(normal.length()).toBeCloseTo(1, 4);
      expect(normal.dot(point.clone().normalize())).toBeGreaterThan(0.99);
      minZ = Math.min(minZ, point.z);
      maxZ = Math.max(maxZ, point.z);
    }
    expect(minZ).toBeLessThan(-0.9);
    expect(maxZ).toBeGreaterThan(0.9);
  });
});

describe("the shared grains", () => {
  it("builds one buffer for every user and frees it when the last lets go", () => {
    const first = acquireGrains();
    const dispose = vi.spyOn(first, "dispose");
    expect(first.getAttribute("position").count).toBe(GRAIN_COUNT);
    expect(first.getAttribute("aNormal").count).toBe(GRAIN_COUNT);
    expect(first.getAttribute("aSeed").count).toBe(GRAIN_COUNT);
    expect(first.getAttribute("aSeed").itemSize).toBe(4);

    const second = acquireGrains();
    expect(second).toBe(first);

    releaseGrains();
    expect(dispose).not.toHaveBeenCalled();
    releaseGrains();
    expect(dispose).toHaveBeenCalledOnce();

    const fresh = acquireGrains();
    expect(fresh).not.toBe(first);
    releaseGrains();
  });

  it("lays the same grains out on every visit", () => {
    const first = acquireGrains();
    const positions = Array.from(first.getAttribute("position").array.slice(0, 30));
    releaseGrains();
    const second = acquireGrains();
    expect(Array.from(second.getAttribute("position").array.slice(0, 30))).toEqual(positions);
    releaseGrains();
  });

  it("is harmless to release with nothing held", () => {
    expect(() => releaseGrains()).not.toThrow();
    const geometry = acquireGrains();
    expect(geometry.getAttribute("position").count).toBe(GRAIN_COUNT);
    releaseGrains();
  });
});
