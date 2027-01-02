/*
  The footer globe's geometry, with nothing drawn: a sphere of latitude and longitude lines, turned and tilted, then
  squashed flat the way an eye sees it from far away. It shows no countries and no places, so it says nothing the site
  does not publish; it is a ball of lines that turns.

  The loop is seamless because the angle is a pure function of time with one period. There is no frame to cut and no
  video to rewind: time T and time T + LOOP_SECONDS are the same picture, whatever the browser did in between.
*/

/** One full turn: 30 seconds, four times quicker than the 120 it had, at the owner's word ("make the globe spin faster"). Still a planet turning, not a spinner. */
export const LOOP_SECONDS = 30;
/** How far the pole leans toward the viewer, in radians: enough to see the north cap, not so much that it looks like a map. */
export const TILT = 0.42;
/** The pose held when motion is reduced. */
export const STILL_SPIN = 0.9;
/** Degrees between neighbouring lines of the same kind. */
export const STEP_DEGREES = 30;
/** Degrees between the points that make up one line: small enough to look round at the largest size the page draws. */
const SAMPLE_DEGREES = 3;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type LineKind = "equator" | "parallel" | "meridian";

export interface Line {
  kind: LineKind;
  points: Vec3[];
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The angle at a given moment, in [0, 2π). Periodic: the same at 0 and at LOOP_SECONDS, however long the page has been open. */
export function spinAt(seconds: number): number {
  const turns = (((seconds / LOOP_SECONDS) % 1) + 1) % 1;
  return turns * Math.PI * 2;
}

function onSphere(latitude: number, longitude: number): Vec3 {
  const lat = radians(latitude);
  const lon = radians(longitude);
  return { x: Math.cos(lat) * Math.sin(lon), y: Math.sin(lat), z: Math.cos(lat) * Math.cos(lon) };
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let value = from; value < to + 1e-9; value += step) out.push(value);
  return out;
}

let cached: Line[] | undefined;

/**
 * Every line of the globe on a sphere of radius one: parallels every 30° from 60° south to 60° north (the equator is its
 * own kind, drawn brighter), and a meridian every 30°, each running pole to pole. Built once.
 */
export function graticule(): Line[] {
  if (cached) return cached;
  const lines: Line[] = [];
  for (const latitude of range(-60, 60, STEP_DEGREES)) {
    const points = range(0, 360, SAMPLE_DEGREES).map((longitude) => onSphere(latitude, longitude));
    lines.push({ kind: latitude === 0 ? "equator" : "parallel", points });
  }
  for (const longitude of range(0, 360 - STEP_DEGREES, STEP_DEGREES)) {
    const points = range(-90, 90, SAMPLE_DEGREES).map((latitude) => onSphere(latitude, longitude));
    lines.push({ kind: "meridian", points });
  }
  cached = lines;
  return lines;
}

/** Where a point of the sphere is once it has turned about the vertical axis by `spin` and leaned toward the viewer by `tilt`. z > 0 faces the viewer. */
export function turn(point: Vec3, spin: number, tilt: number): Vec3 {
  const sinSpin = Math.sin(spin);
  const cosSpin = Math.cos(spin);
  const x = point.x * cosSpin + point.z * sinSpin;
  const z = -point.x * sinSpin + point.z * cosSpin;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  return { x, y: point.y * cosTilt - z * sinTilt, z: point.y * sinTilt + z * cosTilt };
}

/** The points where a parallel crosses a meridian, which the picture marks with a dot (the same wire-and-dot language as the cluster above it). */
export function crossings(): Vec3[] {
  const points: Vec3[] = [];
  for (const latitude of range(-60, 60, STEP_DEGREES)) {
    for (const longitude of range(0, 360 - STEP_DEGREES, STEP_DEGREES)) points.push(onSphere(latitude, longitude));
  }
  return points;
}
