import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useMotion";
import { useNear } from "@/morph/useStage";
import { STILL_SPIN, spinAt } from "./globeMath";
import { paintGlobe } from "./paint";
import "./globe.css";

/** At 30 frames a second a turn of one in 30 seconds moves the globe 0.4 degrees a frame, under two pixels at its edge: nothing is gained by drawing more. */
const FRAME_MS = 33;
const MAX_PIXEL_RATIO = 2;

/**
 * A ball of latitude and longitude lines at the foot of the home page, turning once every two minutes and then again,
 * with no seam. Pure decoration: it shows no place and says nothing, so it is hidden from assistive technology.
 *
 * It is a 2D canvas, so it downloads nothing and adds no graphics context to the page. It draws only while it is on screen
 * and the tab is showing; with reduced motion it is drawn once, in one pose.
 */
export function FooterGlobe() {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const near = useNear(frame, true, "120px 0px");

  useEffect(() => {
    const element = canvas.current;
    const holder = frame.current;
    if (!near || !element || !holder) return;
    const context = element.getContext("2d");
    if (!context) return;

    let spin = reduced ? STILL_SPIN : spinAt(performance.now() / 1000);
    let handle = 0;
    let last = 0;

    const fit = () => {
      const scale = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      const { width, height } = holder.getBoundingClientRect();
      element.width = Math.max(1, Math.round(width * scale));
      element.height = Math.max(1, Math.round(height * scale));
      paintGlobe(context, element.width, element.height, spin, scale);
    };
    const draw = (now: number) => {
      handle = requestAnimationFrame(draw);
      if (now - last < FRAME_MS) return;
      last = now;
      spin = spinAt(now / 1000);
      paintGlobe(context, element.width, element.height, spin, Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    };
    const run = () => {
      if (reduced || handle || document.hidden) return;
      handle = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(handle);
      handle = 0;
    };
    const visibility = () => (document.hidden ? stop() : run());

    fit();
    run();
    document.addEventListener("visibilitychange", visibility);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(fit);
    observer?.observe(holder);
    if (!observer) window.addEventListener("resize", fit);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", visibility);
      observer?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [near, reduced]);

  return (
    <div ref={frame} className="globe" aria-hidden="true" data-motion={reduced ? "still" : "turning"}>
      <canvas ref={canvas} className="globe__canvas" />
    </div>
  );
}
