/**
 * The flight as arithmetic. One number, how far the stage has been scrolled through (0 to 1), decides everything the
 * home page does: how far the camera has gone (the shader), when the words on the wall leave, when the line in the sky
 * arrives, when the hint to scroll goes, and when the header stops being bare ink on the wall and becomes the site's own bar. It lives here, apart from
 * the DOM, so the timings can be tested without a browser.
 */

/** Smooth ramp from 0 at `from` to 1 at `to` (either order). */
export function ramp(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export interface FlightLook {
  /** The camera: 0 at the cabin wall, 1 in open sky. */
  progress: number;
  /** 0 while the sky is being watched, 1 once the page is being read. */
  dim: number;
  /** Opacity of the words on the wall, how far they have slid left, and how far they have come toward the glass (they are on the wall the camera is flying at), in pixels. */
  hero: number;
  heroShift: number;
  heroDepth: number;
  /** Opacity of the line in the sky, how far below its place it still is, and how far beyond its place it still is in depth, in pixels. */
  beyond: number;
  beyondShift: number;
  beyondDepth: number;
  /** Opacity of the hint to scroll: there on the first screen, gone with the first scroll. */
  cue: number;
  /** How far the cloud deck has streamed toward the viewer since the flight ended, in the shader's own units: 0 until then. */
  drift: number;
  /** True once the camera has left the wall: the header is the site's own dark bar. Before that it is bare, ink on the wall. */
  bar: boolean;
}

/** The viewing distance the words' depth is measured against, in pixels: a layer pushed this far toward the glass would be on it. */
export const EYE = 900;
/** How far toward the glass the words on the wall are by the time they have gone, and how far back in the sky the line starts. */
export const PUSH = 240;

/**
 * The camera, as the shader draws it. The window grows from its size on the wall (1) to 7, by which time its frame is well off the
 * screen, and its middle moves from the right of the screen to the centre. Both are over by these points of the flight, so the
 * frame has gone by about a third of the way and the rest is sky. The growth starts gently and quickens (a power of 1.5), so a
 * first nudge of the wheel is seen at once and the window is not still a thumbnail a screen down the page.
 */
export const GROWN_BY = 0.45;
export const CENTRED_BY = 0.34;

/** The window's size at this point of the flight: the same curve as the shader's (sky/shaders.ts), kept here so it can be tested. */
export function windowScale(progress: number): number {
  const u = Math.min(1, Math.max(0, progress / GROWN_BY));
  return 1 + 6 * u * Math.sqrt(u);
}

/**
 * How far the deck of cloud moves toward the viewer for each pixel the page is scrolled once the flight is over, in the shader's
 * units (one cloud is about one unit across, so a screen of scrolling moves the deck about a cloud). Nothing moves during the
 * flight itself, so the sky under the line is the one the line's contrast was measured on.
 */
export const DRIFT_PER_PX = 0.0012;

/** How far into the flight the window has grown under the header. It is a switch, not a fade: a half-faded bar is grey ink on grey. */
export const BAR_AT = 0.1;

/**
 * @param top where the stage starts, relative to the viewport (a stage that has not reached the top is positive)
 * @param height how tall the stage is
 * @param viewport how tall the window is
 */
export function flightLook(top: number, height: number, viewport: number): FlightLook {
  const span = Math.max(1, height - viewport);
  const progress = Math.min(1, Math.max(0, -top / span));
  const hero = 1 - ramp(0, 0.13, progress);
  // The line is the proof the flight carries (the run's own figure), so it arrives as soon as the camera is through the glass,
  // not after a screen of empty sky: the frame has left the words' side of the screen by then (see the sky shader's `P`).
  const beyond = ramp(0.52, 0.7, progress);
  return {
    progress,
    // The stage's bottom edge is the window's bottom edge when the flight ends; as it rises past, the sky settles for reading.
    dim: ramp(viewport, viewport * 0.2, top + height),
    hero,
    heroShift: -48 * (1 - hero),
    heroDepth: PUSH * (1 - hero),
    beyond,
    beyondShift: 24 * (1 - beyond),
    beyondDepth: PUSH * (beyond - 1),
    cue: 1 - ramp(0, 0.04, progress),
    drift: DRIFT_PER_PX * Math.max(0, -top - span),
    bar: progress >= BAR_AT,
  };
}

/** A words layer is taken out of the tab order and the reading order once it has faded out. */
export const FADED = 0.02;
