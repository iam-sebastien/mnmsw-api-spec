/**
 * How a small object turns under the pointer. It is a turntable: while the pointer is over its row it turns slowly by itself and
 * leans with where the pointer is along the row; when the pointer leaves it comes home the short way round. Everything here is a
 * pure function of the numbers, so the feel can be tested without a graphics context.
 */

/** Radians a second it turns by itself while hovered. */
export const HOVER_SPIN = 0.58;
/** Radians of lean at either end of the row. */
export const STEER = 0.7;
/** How quickly it follows its target, per second. */
export const FOLLOW = 10;
/** Closer than this to the target counts as arrived. */
export const ARRIVED = 0.001;

export interface Turn {
  /** The resting angle the object comes back to. */
  base: number;
  /** The angle it is drawn at now. */
  angle: number;
  /** How far the slow turn has gone while hovered. */
  spin: number;
  /** Where the pointer is along the row, -1 to 1. */
  x: number;
  hover: boolean;
}

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Where the pointer is along a row, -1 at the left edge and 1 at the right, whatever the pointer does past either edge. */
export function along(clientX: number, left: number, width: number): number {
  return width > 0 ? clamp((2 * (clientX - left)) / width - 1, -1, 1) : 0;
}

/** The difference between two angles by the short way round, so an object that has turned several times does not rewind. */
export function shortest(delta: number): number {
  return Math.atan2(Math.sin(delta), Math.cos(delta));
}

export function target(turn: Turn, reduced: boolean): number {
  return turn.base + (turn.hover && !reduced ? turn.spin + turn.x * STEER : 0);
}

/**
 * One frame. With reduced motion the object is simply at its target (which is its resting angle, since it never hovers); otherwise it
 * eases toward the target and `moving` says whether another frame is needed.
 */
export function advance(turn: Turn, dt: number, reduced: boolean): { turn: Turn; moving: boolean } {
  const spin = turn.hover && !reduced ? turn.spin + dt * HOVER_SPIN : turn.spin;
  const next = { ...turn, spin };
  const delta = shortest(target(next, reduced) - turn.angle);
  const moving = !reduced && (turn.hover || Math.abs(delta) > ARRIVED);
  next.angle = turn.angle + (moving ? delta * (1 - Math.exp(-FOLLOW * dt)) : delta);
  return { turn: next, moving };
}

/** The pointer has left: stop turning by itself and go home. */
export function release(turn: Turn): Turn {
  return { ...turn, hover: false, spin: 0, x: 0 };
}
