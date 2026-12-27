/**
 * A number that follows another without jumping. The home page's camera and the cluster's front are the scroll position, and a
 * mouse wheel moves that position in steps; showing every step as it lands is what makes a scroll-driven picture feel
 * ratcheted. So the picture is told where the scroll is and eases the last stretch itself. The page still scrolls natively,
 * so keys, anchors, find in page and a screen reader are untouched; only what is drawn from the position is a few frames behind it.
 */

/** How fast the shown value closes on the target, per second. 8 is about a tenth of a second to cover most of the distance. */
export const EASE_RATE = 8;

/** The longest step taken for one frame, so a tab that was in the background does not leap to the end in one go. */
const LONGEST_FRAME = 0.05;

/** Where a value that was at `current` is after `seconds` of closing on `target`; exponential, so it never overshoots and does not depend on the frame rate. */
export function damp(current: number, target: number, seconds: number, rate = EASE_RATE): number {
  return target + (current - target) * Math.exp(-rate * Math.max(0, seconds));
}

/**
 * Whether the visitor has a mouse or trackpad. A touch screen already carries its own momentum, so easing on top of it would
 * only add lag: it is left direct there, as it is by the usual smooth-scroll libraries.
 */
export function finePointer(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
}

export interface Easer {
  /** Aim at `target`. `jump` (a resize, the first measurement) shows it at once instead of easing there. */
  to(target: number, jump?: boolean): void;
  /** Stop easing and leave the value where it is shown. */
  stop(): void;
}

export interface EaserOptions {
  rate?: number;
  /** How close counts as arrived, in the value's own units. */
  epsilon?: number;
  /** False shows every target at once, as a touch screen does. */
  smooth?: boolean;
}

/**
 * Calls `apply` with the shown value: at once for the first target and whenever easing is off, otherwise once a frame until the
 * value has reached the target, and then not at all, so a page at rest draws nothing.
 */
export function createEaser(apply: (shown: number) => void, { rate = EASE_RATE, epsilon = 0.0005, smooth = finePointer() }: EaserOptions = {}): Easer {
  let shown = Number.NaN;
  let target = Number.NaN;
  let frame = 0;
  let last = 0;

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  const step = (now: number) => {
    frame = 0;
    shown = damp(shown, target, Math.min(LONGEST_FRAME, (now - last) / 1000), rate);
    last = now;
    if (Math.abs(shown - target) <= epsilon) shown = target;
    apply(shown);
    if (shown !== target) frame = requestAnimationFrame(step);
  };

  return {
    to(next, jump = false) {
      target = next;
      if (!smooth || jump || Number.isNaN(shown)) {
        stop();
        shown = next;
        apply(next);
        return;
      }
      if (frame || shown === next) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    },
    stop,
  };
}
