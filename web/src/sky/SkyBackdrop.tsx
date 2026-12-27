import { useEffect, useRef, useSyncExternalStore } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { PHONE_QUERY, useReducedMotion } from "@/hooks/useMotion";
import { Starfield } from "@/night/Starfield";
import { createPainter, skyAvailable } from "./painter";
import { onSky, setSky, sky } from "./store";

/** The frame held for anyone who asked for no motion, and by every page with nothing to watch. */
const STILL_SECONDS = 14;
/**
 * Drifting clouds need no more than about 30 frames a second: every second frame of a 60 Hz screen, every fourth of a
 * 120 Hz one. The few milliseconds of slack are what make it every second frame; a threshold of exactly 33.3 ms would
 * miss by a hair and settle at every third. A scroll draws on every frame.
 */
const DRIFT_FRAME_MS = 29;
/** How much of the way to where the page says it should be the sky goes each frame: the flight has a little weight. */
const EASE = 0.16;
const SETTLED = 0.0005;
/** Once the page is being read the clouds stop drifting. */
const STOP_DRIFT_AT = 0.98;

const approach = (from: number, to: number) => (Math.abs(to - from) < SETTLED ? to : from + (to - from) * EASE);

function SkyCanvas({ moving }: { moving: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const phone = useMediaQuery(PHONE_QUERY);
  // Clouds drift and the view follows the pointer only where that is welcome and affordable. A phone still redraws as the
  // page scrolls (the flight), it just does not keep a frame loop running when nothing is changing.
  const animate = moving && !reduced && !phone;

  useEffect(() => {
    const element = canvas.current;
    const painter = element ? createPainter(element) : null;
    if (!element || !painter) {
      setSky({ lost: true });
      return;
    }
    const shown = { progress: sky.progress, dim: sky.dim, drift: sky.drift };
    const pointer: [number, number] = [0, 0];
    const target: [number, number] = [0, 0];
    const started = performance.now();
    let frame = 0;
    let last = 0;
    let dirty = true;

    const paint = (now: number) => {
      last = now;
      dirty = false;
      painter.draw({
        seconds: animate ? (now - started) / 1000 : STILL_SECONDS,
        progress: shown.progress,
        dim: shown.dim,
        drift: shown.drift,
        pointer,
      });
    };

    const tick = (now: number) => {
      frame = 0;
      const next = [
        approach(shown.progress, sky.progress), approach(shown.dim, sky.dim),
        approach(pointer[0], target[0]), approach(pointer[1], target[1]), approach(shown.drift, sky.drift),
      ];
      // The step that lands on the target is painted too: stopping before it would leave the sky a hair short.
      const moved = next[0] !== shown.progress || next[1] !== shown.dim || next[2] !== pointer[0] || next[3] !== pointer[1] || next[4] !== shown.drift;
      [shown.progress, shown.dim, pointer[0], pointer[1], shown.drift] = next;
      const settled = shown.progress === sky.progress && shown.dim === sky.dim && pointer[0] === target[0] && pointer[1] === target[1] && shown.drift === sky.drift;
      const drifting = animate && sky.dim < STOP_DRIFT_AT;
      if (dirty || moved || (drifting && now - last >= DRIFT_FRAME_MS)) paint(now);
      if (!settled || drifting) frame = requestAnimationFrame(tick);
    };

    const wake = () => {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(tick);
    };

    // Resizing clears a canvas, so the new size is drawn at once rather than a frame later.
    const size = () => {
      const box = element.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 1) * (animate ? 0.75 : 0.9);
      painter.resize(box.width * scale, box.height * scale);
      paint(performance.now());
    };

    const follow = (event: PointerEvent) => {
      target[0] = event.clientX / window.innerWidth - 0.5;
      target[1] = -(event.clientY / window.innerHeight - 0.5);
      wake();
    };
    const lose = (event: Event) => {
      event.preventDefault();
      setSky({ lost: true });
    };

    // The first size draws the sky; the loop starts at once only if the clouds are to drift.
    size();
    if (animate && sky.dim < STOP_DRIFT_AT) frame = requestAnimationFrame(tick);
    const unsubscribe = onSky(wake);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(size);
    observer?.observe(element);
    if (!observer) window.addEventListener("resize", size);
    if (animate) window.addEventListener("pointermove", follow);
    element.addEventListener("webglcontextlost", lose);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      observer?.disconnect();
      window.removeEventListener("resize", size);
      window.removeEventListener("pointermove", follow);
      element.removeEventListener("webglcontextlost", lose);
      painter.dispose();
    };
  }, [animate]);

  return <canvas ref={canvas} className="night-sky night-sky--fixed" aria-hidden="true" />;
}

/**
 * The sky behind every public page, fixed to the window. It is drawn, not downloaded (sky/shaders.ts). Where the browser
 * cannot draw it, or the graphics context is lost, the night starfield the site used before takes its place, so the page
 * is never left without a ground. It is decoration: hidden from assistive technology, and it never takes a click.
 */
export function SkyBackdrop({ moving = false }: { moving?: boolean }) {
  const lost = useSyncExternalStore(onSky, () => sky.lost);
  if (lost || !skyAvailable()) return <Starfield fixed moving={moving} />;
  return <SkyCanvas moving={moving} />;
}
