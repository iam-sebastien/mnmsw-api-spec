/*
  Where the eagle looks. Pure maths, no DOM: the pointer's position becomes a gaze (which way, how far, each axis -1..1),
  and a gaze becomes a pose (how far the head and the pupil move). The renderer turns a pose into pixels.

  All positions are in the pixels of eagle.webp itself (2580 x 3192), so they hold at any size the picture is drawn at.
*/

export const EAGLE_W = 2580;
export const EAGLE_H = 3192;

/** The centre of the eye, measured on the photograph. */
export const EYE = { x: 1060, y: 599 };

/**
 * The head moves as one piece. This ellipse holds all of it, beak tip and crest included, so nothing inside it
 * changes shape; the soft edge, out to `SOFT` times the radius, is where the neck takes up the turn.
 */
export const HEAD = { x: 1050, y: 680, rx: 390, ry: 310 };
export const SOFT = 1.6;

/** The head turns about the base of the neck. */
export const PIVOT = { x: 1080, y: 1010 };

/** The pupil slides inside the iris (radius about 40) and never leaves it: the pupil itself is about 16. */
export const IRIS = { inner: 26, outer: 44 };

export interface Point {
  x: number;
  y: number;
}

/** How far the head and the pupil have moved from the photograph, in image pixels (roll in radians). */
export interface Pose {
  headX: number;
  headY: number;
  roll: number;
  eyeX: number;
  eyeY: number;
}

export const REST: Pose = { headX: 0, headY: 0, roll: 0, eyeX: 0, eyeY: 0 };

/** The furthest each part goes, at a gaze of 1. */
export const REACH = { headX: 20, headY: 12, roll: 0.04, eyeX: 14, eyeY: 9 };

export const clamp = (value: number, low = -1, high = 1) => Math.max(low, Math.min(high, value));

/**
 * Which way the bird looks: from its eye toward the pointer. `reach` is the distance, in screen pixels, at which the
 * gaze is nearly full; closer in it eases, so a pointer near the face turns the eyes a little rather than all the way.
 */
export function gazeToward(pointer: Point, eye: Point, reach: number): Point {
  const span = Math.max(1, reach);
  return {
    x: Math.tanh(((pointer.x - eye.x) / span) * 1.4),
    y: Math.tanh(((pointer.y - eye.y) / span) * 1.4),
  };
}

/**
 * The head and the eyes need not look the same way at the same moment: the eyes lead and the head follows, so each
 * has its own gaze. Looking up lifts the beak (a negative roll turns the head anticlockwise on screen).
 */
export function poseFor(head: Point, eyes: Point): Pose {
  return {
    headX: head.x * REACH.headX,
    headY: head.y * REACH.headY,
    roll: head.y * REACH.roll,
    eyeX: eyes.x * REACH.eyeX,
    eyeY: eyes.y * REACH.eyeY,
  };
}

/** One step toward a target at `rate` per second, the same however long the frame took. */
export function approach(current: number, target: number, rate: number, seconds: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * seconds));
}

/** Close enough that another frame would not show. */
export function arrived(a: Point, b: Point, within = 0.002): boolean {
  return Math.abs(a.x - b.x) < within && Math.abs(a.y - b.y) < within;
}
