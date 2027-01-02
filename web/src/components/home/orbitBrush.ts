import * as THREE from "three";

/**
 * The parts of the hover dissolve that need no GPU: where the grains come from, how the brush and its exposure move,
 * and the one buffer of grains the six bodies share. See OrbitDissolve.tsx for the scene side.
 */

/** Brush position eases at about 16 per second; exposure rises at 7.5 and falls at 3.5, as `1 - exp(-rate * dt)`. */
export const BRUSH_RATE = 16;
export const EXPOSURE_UP = 7.5;
export const EXPOSURE_DOWN = 3.5;
/** Brush radius in body radii: a cap about a third of the way across the visible face. */
export const BRUSH_RADIUS = 0.34;
/** Samples on the surface. Every body is the same sphere, so one set serves all six. */
export const GRAIN_COUNT = 30000;
/** Below this, a released brush counts as gone and exposure is set to exactly zero. */
const GONE = 0.002;

/** Uniforms are the GPU's copy of a number; three.js reads them every frame, so they are written in place. */
export function setUniform<T>(uniform: THREE.IUniform<T>, value: T): void {
  uniform.value = value;
}

export const ease = (current: number, target: number, rate: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

export interface Brush {
  position: THREE.Vector3;
  exposure: number;
}

export const createBrush = (): Brush => ({ position: new THREE.Vector3(0, 9, 0), exposure: 0 });

/**
 * One frame of the brush. `hit` is where the pointer meets the intact body, in the body's own coordinates, or null.
 * The first touch puts the brush straight on the hit; after that it follows with a little lag. On release exposure
 * falls to exactly zero, so the surface returns to one solid with nothing left over.
 */
export function stepBrush(brush: Brush, hit: THREE.Vector3 | null, dt: number): void {
  if (hit) {
    if (brush.exposure <= 0) brush.position.copy(hit);
    else brush.position.lerp(hit, 1 - Math.exp(-BRUSH_RATE * dt));
    brush.exposure = ease(brush.exposure, 1, EXPOSURE_UP, dt);
    return;
  }
  brush.exposure = ease(brush.exposure, 0, EXPOSURE_DOWN, dt);
  if (brush.exposure < GONE) brush.exposure = 0;
}

export interface HoverPointer {
  x: number;
  y: number;
  /** True while a mouse or pen rests over the scene, not pressed and not on a control. */
  active: boolean;
}

export const createHoverPointer = (): HoverPointer => ({ x: 0, y: 0, active: false });

export interface Samples {
  position: Float32Array;
  normal: Float32Array;
  /** Four stable random numbers per sample: how far it travels, how far within that, its size, a warm highlight. */
  seed: Float32Array;
}

/**
 * Scatter `count` points over a mesh's surface, uniformly by triangle area: a cumulative area table picks the
 * triangle, and barycentric weights [1-u, u(1-v), uv] with u = sqrt(random) place the point in it. Normals are
 * interpolated the same way. Zero-area triangles (a sphere's poles) are never chosen.
 */
export function sampleSurface(geometry: THREE.BufferGeometry, count: number, random: () => number): Samples {
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const index = geometry.getIndex();
  const triangles = (index ? index.count : positions.count) / 3;
  const corner = (triangle: number, vertex: number) => (index ? index.getX(triangle * 3 + vertex) : triangle * 3 + vertex);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cumulative = new Float64Array(triangles);
  let total = 0;
  for (let t = 0; t < triangles; t += 1) {
    a.fromBufferAttribute(positions, corner(t, 0));
    b.fromBufferAttribute(positions, corner(t, 1));
    c.fromBufferAttribute(positions, corner(t, 2));
    total += b.sub(a).cross(c.sub(a)).length() / 2;
    cumulative[t] = total;
  }

  const samples: Samples = {
    position: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    seed: new Float32Array(count * 4),
  };
  const point = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < count; i += 1) {
    // The first triangle whose running total passes the draw.
    const draw = random() * total;
    let low = 0;
    let high = triangles - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (cumulative[middle] < draw) low = middle + 1;
      else high = middle;
    }
    const u = Math.sqrt(random());
    const v = random();
    const weights = [1 - u, u * (1 - v), u * v];

    point.set(0, 0, 0);
    direction.set(0, 0, 0);
    for (let k = 0; k < 3; k += 1) {
      const vertex = corner(low, k);
      point.addScaledVector(corners[k].fromBufferAttribute(positions, vertex), weights[k]);
      direction.addScaledVector(corners[k].fromBufferAttribute(normals, vertex), weights[k]);
    }
    direction.normalize();
    point.toArray(samples.position, i * 3);
    direction.toArray(samples.normal, i * 3);
    samples.seed.set([random(), random(), random(), random()], i * 4);
  }
  return samples;
}

/** Deterministic, so the grains are the same on every visit. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let shared: { geometry: THREE.BufferGeometry; users: number } | null = null;

/**
 * The one buffer of grains, built on first use from the same sphere the bodies are drawn with. Each user must call
 * `releaseGrains` once; the buffer is freed when the last one does.
 */
export function acquireGrains(): THREE.BufferGeometry {
  if (!shared) {
    const sphere = new THREE.SphereGeometry(1, 96, 64);
    const samples = sampleSurface(sphere, GRAIN_COUNT, seeded(2027));
    sphere.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(samples.position, 3));
    geometry.setAttribute("aNormal", new THREE.BufferAttribute(samples.normal, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(samples.seed, 4));
    shared = { geometry, users: 0 };
  }
  shared.users += 1;
  return shared.geometry;
}

export function releaseGrains(): void {
  if (!shared) return;
  shared.users -= 1;
  if (shared.users > 0) return;
  shared.geometry.dispose();
  shared = null;
}
