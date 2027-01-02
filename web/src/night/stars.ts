/**
 * The night sky behind the pages: where each star is and how bright it is. Pure, so the same sky is drawn on every visit
 * and on every page (a star does not jump when you move from one page to the next), and so it can be tested without a canvas.
 */
export interface Star {
  /** Position as a fraction of the sky's width and height. */
  x: number;
  y: number;
  /** Radius in CSS pixels. */
  r: number;
  /** Resting brightness, 0 to 1. */
  alpha: number;
  /** How fast it twinkles, in radians a second, and where in the cycle it starts. */
  speed: number;
  phase: number;
  /** A few stars are champagne rather than blue-white, the page's one accent colour. */
  warm: boolean;
}

export const STAR_SEED = 20261226;

/** About one star for every 9,000 square pixels, never fewer than a sparse sky and never a crowd. */
export function starCount(width: number, height: number): number {
  return Math.min(260, Math.max(40, Math.round((width * height) / 9000)));
}

/** A small seeded generator (mulberry32), so a seed always gives the same sky. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** The first `count` stars of the sky for this seed: asking for more only adds stars, it never moves the ones already there. */
export function makeStars(count: number, seed: number = STAR_SEED): Star[] {
  const next = random(seed);
  return Array.from({ length: count }, () => {
    const x = next();
    const y = next();
    const size = next();
    const alpha = 0.25 + next() * 0.6;
    const speed = 0.3 + next() * 1.1;
    const phase = next() * Math.PI * 2;
    const warm = next() < 0.11;
    // Most stars are a point; a few are a little larger, and those are the bright ones.
    return { x, y, r: 0.45 + size * size * 1.1, alpha, speed, phase, warm };
  });
}

/**
 * How far the nearest stars drift sideways, in CSS pixels a second. Farther stars drift less. This is the one number that sets how
 * fast the sky moves (the twinkle is a brightness, and the scroll follow is PARALLAX). It was 5, then 6.75 at the owner's word ("a little
 * bit faster"), and is 13.5 at their next ("make the background stars move faster"): double the last, a drift you can watch across a
 * page, which takes the nearest star a little over a minute to cross a 1,000px sky.
 */
export const DRIFT = 13.5;
/** How much of the page's scroll the nearest stars follow (0.14 is 14%). Farther stars follow less, which is what gives the sky depth. */
export const PARALLAX = 0.14;

/** Nearer stars are the larger ones: 0.25 for a pinpoint to 1 for the largest. Worked out from the radius, so no star's place changes. */
export function depth(star: Star): number {
  return 0.25 + 0.75 * Math.min(1, Math.max(0, (star.r - 0.45) / 1.1));
}

const wrap = (value: number) => ((value % 1) + 1) % 1;

/**
 * Where a star is after `seconds` of drifting and with the page scrolled `scroll` pixels, as fractions of the sky. It drifts
 * sideways and, as the page scrolls down, rises more slowly than the page does; leaving one edge it returns by the other. With
 * no time and no scroll it is exactly where `makeStars` put it.
 */
export function place(star: Star, seconds: number, scroll: number, width: number, height: number): { x: number; y: number } {
  const near = depth(star);
  return { x: wrap(star.x + (seconds * DRIFT * near) / width), y: wrap(star.y - (scroll * PARALLAX * near) / height) };
}

/** How bright a star is at this moment: its resting brightness, dipping by up to 30% as it twinkles. */
export function twinkle(star: Star, seconds: number): number {
  return star.alpha * (0.7 + 0.3 * Math.sin(seconds * star.speed + star.phase));
}
