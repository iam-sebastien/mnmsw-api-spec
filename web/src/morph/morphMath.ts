/**
 * The morph's arithmetic, apart from anything that draws. The cluster is solid on one side of a sweeping front and wire on
 * the other; scrolling through the pinned stage moves the front across the cloud, once, and back again when scrolled up.
 */

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function smooth(low: number, high: number, value: number): number {
  const t = clamp01((value - low) / (high - low));
  return t * t * (3 - 2 * t);
}

/** How far the page is through a pinned stage: 0 when its top meets the window's top, 1 when its bottom meets the window's bottom. */
export function stageProgress(top: number, height: number, viewport: number): number {
  const run = height - viewport;
  return run <= 0 ? 0 : clamp01(-top / run);
}

/** The first and last tenth of the scroll hold still, so both ends are a settled picture and not a moment passed through. */
export const HOLD = 0.1;

/** Where the front is, 0 (nothing swept: all solid) to 1 (all swept: all wire). */
export function sweepAt(progress: number): number {
  return smooth(0, 1, clamp01((progress - HOLD) / (1 - 2 * HOLD)));
}

/** The scene's x, in the cloud's own frame, the front stands at: clear of the cloud at both ends, so 0 and 1 are fully solid and fully wire. */
export function frontAt(progress: number, span: { min: number; max: number }, margin = 0.7): number {
  return span.min - margin + sweepAt(progress) * (span.max - span.min + 2 * margin);
}

/** The cloud turns as the front crosses it, so the wire is read from a different side than the solid was. */
export function turnAt(progress: number): number {
  return 0.35 + 0.9 * clamp01(progress);
}

/** The cloud is tipped a little towards the viewer all the way through. */
export const TIP = 0.22;

const HALF_FOV = Math.tan((38 / 2) * (Math.PI / 180));

/** A sphere the picture must hold: a project's ring set, which stands a little outside its applications. */
export interface Ball {
  centre: readonly [number, number, number];
  radius: number;
}

/**
 * How far back the camera stands (fov 38) to hold every ball at the given turn about the vertical and tip towards the
 * viewer. Measured after the turn, ball by ball, because one swinging towards the camera is nearer and so looks larger.
 */
export function fitDistance(balls: readonly Ball[], aspect: number, turn: number, tip: number): number {
  const [cosT, sinT, cosP, sinP] = [Math.cos(turn), Math.sin(turn), Math.cos(tip), Math.sin(tip)];
  let distance = 4;
  for (const { centre: [x, y, z], radius } of balls) {
    const sideways = x * cosT + z * sinT;
    const depth = -x * sinT + z * cosT;
    const high = y * cosP - depth * sinP;
    const near = y * sinP + depth * cosP + radius;
    distance = Math.max(distance, near + (Math.abs(high) + radius) / HALF_FOV, near + (Math.abs(sideways) + radius) / (HALF_FOV * Math.max(0.5, aspect)));
  }
  return distance * 1.06;
}

/** With reduced motion the cloud holds one composed pose, half solid and half wire. */
export const STILL_PROGRESS = 0.5;

/** How much of each caption shows. They swap where the front is in the middle of the cloud, and are never both full. */
export function captionWeights(progress: number): { live: number; structure: number } {
  return { live: 1 - smooth(0.38, 0.5, progress), structure: smooth(0.5, 0.62, progress) };
}

/** How visible the scanning sheet is: gone at both ends, where the front is outside the cloud. */
export function sheetShow(progress: number): number {
  const sweep = sweepAt(progress);
  return Math.min(smooth(0, 0.05, sweep), 1 - smooth(0.95, 1, sweep));
}
