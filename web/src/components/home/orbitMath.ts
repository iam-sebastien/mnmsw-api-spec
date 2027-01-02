/**
 * Geometry and timing shared by the WebGL orbit and its CSS fallback, so both move the same way.
 *
 * Positions are continuous: layer i is at the front when the position is i (mod count). Stepping right adds 1, so the
 * orbit always turns the short way and a full lap never snaps back.
 */

/** Seconds for one step of the orbit. Longer jumps take a little longer, never more than twice this. */
export const STEP_SECONDS = 1.35;

export interface OrbitSlot {
  x: number;
  y: number;
  z: number;
  scale: number;
  /** 1 for the layer at the front, falling to 0 a third of the way round. */
  focus: number;
  /** 1 at the front, 0 at the back. */
  depth: number;
}

export function mod(value: number, count: number): number {
  return ((value % count) + count) % count;
}

/** Signed distance from the current position to layer `index`, in steps, wrapped to the short way round. */
export function wrapOffset(index: number, position: number, count: number): number {
  const offset = mod(index - position, count);
  return offset > count / 2 ? offset - count : offset;
}

/** The continuous position nearest to `position` that puts layer `index` at the front. */
export function nearestPosition(position: number, index: number, count: number): number {
  return Math.round(position + wrapOffset(index, position, count));
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

const RADIUS = 5.4;

/** Where a layer sits on the orbit when it is `offset` steps from the front. */
export function slotTransform(offset: number, count: number): OrbitSlot {
  const angle = (offset / count) * Math.PI * 2;
  const depth = (Math.cos(angle) + 1) / 2;
  const scale = 0.4 + 1.85 * depth ** 3.2;
  const focus = Math.max(0, 1 - Math.abs(offset) * 1.5);
  return {
    x: Math.sin(angle) * RADIUS,
    y: 1.25 - 2.85 * depth ** 2.2,
    z: (Math.cos(angle) - 1) * RADIUS * 0.85,
    scale,
    focus: Math.min(1, focus),
    depth,
  };
}

export interface OrbitMotion {
  current: number;
  from: number;
  to: number;
  start: number;
  dragging: boolean;
}

export function createMotion(position: number): OrbitMotion {
  return { current: position, from: position, to: position, start: 0, dragging: false };
}

/**
 * Moves `motion` toward `target` (plus any drag in progress) at time `now`, in seconds. A drag follows the pointer
 * directly; once released, the orbit eases from wherever it is to the target. Returns true while still moving.
 */
export function advanceMotion(motion: OrbitMotion, target: number, drag: number, now: number): boolean {
  if (drag !== 0) {
    motion.current = target + drag;
    motion.dragging = true;
    return true;
  }
  if (motion.dragging || motion.to !== target) {
    motion.from = motion.current;
    motion.to = target;
    motion.start = now;
    motion.dragging = false;
  }
  const distance = Math.abs(motion.to - motion.from);
  const duration = STEP_SECONDS * Math.min(2, 0.75 + 0.25 * Math.max(1, distance));
  const t = Math.min(1, Math.max(0, (now - motion.start) / duration));
  motion.current = motion.from + (motion.to - motion.from) * easeInOutCubic(t);
  if (t >= 1) motion.current = motion.to;
  return t < 1;
}
