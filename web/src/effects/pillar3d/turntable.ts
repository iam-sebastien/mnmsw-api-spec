/**
 * The motion of one pillar object, as plain numbers: no three.js, so it can be tested without a GPU.
 *
 * An object sits on a turntable. Its angle follows a target made of the resting angle (`base`, moved by the turn
 * button) plus, while the pointer is over the card, a yaw taken from the pointer's position and a slow spin. Leaving
 * the card removes the hover part, and the angle returns by the shortest way round, so a long hover never rewinds.
 */

/** Horizontal pointer travel across the artwork maps to +/- this many radians. */
export const YAW_RANGE = 0.7;
/** Extra rotation while hovered, so the object still moves when the pointer pauses. */
export const HOVER_SPIN = 0.58;
/** Larger is snappier; the angle closes 1 - exp(-SMOOTHING * dt) of the gap each frame. */
export const SMOOTHING = 10;
/** One press of the turn button. */
export const TURN_STEP = Math.PI / 3;

const SETTLED = 0.002;

export interface Turntable {
  angle: number;
  base: number;
  yaw: number;
  spin: number;
  hovered: boolean;
}

export function createTurntable(): Turntable {
  return { angle: 0, base: 0, yaw: 0, spin: 0, hovered: false };
}

/** The signed angle from `from` to `to` that is at most half a turn. */
export function shortestDelta(from: number, to: number): number {
  const delta = to - from;
  return Math.atan2(Math.sin(delta), Math.cos(delta));
}

export function pointerYaw(clientX: number, rect: { left: number; width: number }): number {
  if (rect.width <= 0) return 0;
  const across = ((clientX - rect.left) / rect.width) * 2 - 1;
  return Math.max(-1, Math.min(1, across)) * YAW_RANGE;
}

export function hover(turntable: Turntable, yaw: number): void {
  turntable.hovered = true;
  turntable.yaw = yaw;
}

export function release(turntable: Turntable): void {
  turntable.hovered = false;
  turntable.yaw = 0;
  turntable.spin = 0;
}

export function turnBy(turntable: Turntable, step: number = TURN_STEP): void {
  turntable.base += step;
}

export function targetAngle(turntable: Turntable): number {
  return turntable.base + (turntable.hovered ? turntable.yaw + turntable.spin : 0);
}

/** Moves one frame. Returns true while the object is still turning, false once it has settled. */
export function advance(turntable: Turntable, dt: number): boolean {
  if (turntable.hovered) turntable.spin += HOVER_SPIN * dt;
  const delta = shortestDelta(turntable.angle, targetAngle(turntable));
  if (!turntable.hovered && Math.abs(delta) < SETTLED) {
    turntable.angle += delta;
    return false;
  }
  turntable.angle += delta * (1 - Math.exp(-SMOOTHING * dt));
  return true;
}

/** Reduced motion: the composed pose, and turn steps applied at once. */
export function snap(turntable: Turntable): void {
  turntable.angle = turntable.base;
  turntable.yaw = 0;
  turntable.spin = 0;
}

/** How far back a camera must sit for a sphere of `radius` to fit a frame of this aspect, whichever side is tighter. */
export function fitDistance(radius: number, fovDegrees: number, aspect: number): number {
  const vertical = (fovDegrees * Math.PI) / 360;
  const horizontal = Math.atan(Math.tan(vertical) * aspect);
  return radius / Math.sin(Math.min(vertical, horizontal));
}
