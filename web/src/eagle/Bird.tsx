import { useEffect, useRef, useState } from "react";
import { PHONE_QUERY } from "../hooks/useMotion";
import { EAGLE_H, EAGLE_W, EYE, REST, approach, arrived, gazeToward, poseFor, type Point, type Pose } from "./gaze";
import { createGazeRenderer, type GazeRenderer } from "./gazeRenderer";

/** The eyes lead and the head follows: each closes on its target at its own speed (per second). */
const EYE_RATE = 14;
const HEAD_RATE = 4.5;
/** The widest the drawing surface goes, in device pixels: a bird this size fills a large screen. */
const MAX_WIDTH = 2200;
/** How long the drawing surface takes to fade in over the plain picture. */
const FADE_MS = 260;

/** Whether the browser can turn the head: WebGL2, not a phone, not a device with little memory. */
export function gazeAvailable(): boolean {
  if (typeof window === "undefined" || typeof window.WebGL2RenderingContext === "undefined") return false;
  if (typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches) return false;
  const memory = (window.navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return !(typeof memory === "number" && memory <= 4);
}

const whenIdle = (task: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task, { timeout: 600 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 200);
  return () => window.clearTimeout(handle);
};

/**
 * The eagle. Shown as a plain picture until the visitor first moves a pointer; then the head and the eyes follow it.
 * Where the browser cannot do that (a phone, no WebGL2, a visitor who asked for less motion) the picture is all there is.
 */
export function Bird({ active, cover }: { active: boolean; cover: number }) {
  const picture = useRef<HTMLImageElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<GazeRenderer | null>(null);
  const pose = useRef<Pose>(REST);
  const [shown, setShown] = useState(false);
  const [covered, setCovered] = useState(false);

  /* The effect below hands this out once it has a surface to fit, so a change of size can reach it. */
  const fitRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    fitRef.current?.();
  }, [cover, shown]);

  useEffect(() => {
    const image = picture.current;
    const canvas = surface.current;
    if (!active || !image || !canvas || !gazeAvailable()) return;

    /* Fit the surface to the size the bird is drawn at, so it is sharp without being larger than it needs to be. */
    const fit = () => {
      if (!renderer.current) return;
      const width = Math.min(MAX_WIDTH, Math.round(canvas.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2)));
      if (width < 2) return;
      renderer.current.resize(width, Math.round((width * EAGLE_H) / EAGLE_W));
      // Resizing clears the surface: draw again where the head is now, not where it started.
      renderer.current.draw(pose.current);
    };
    fitRef.current = fit;

    let live = true;
    let frame = 0;
    let last = 0;
    let ready = false;
    const target: Point = { x: 0, y: 0 };
    const head: Point = { x: 0, y: 0 };
    const eyes: Point = { x: 0, y: 0 };

    const step = (now: number) => {
      frame = 0;
      const seconds = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      head.x = approach(head.x, target.x, HEAD_RATE, seconds);
      head.y = approach(head.y, target.y, HEAD_RATE, seconds);
      eyes.x = approach(eyes.x, target.x, EYE_RATE, seconds);
      eyes.y = approach(eyes.y, target.y, EYE_RATE, seconds);
      const settled = arrived(head, target) && arrived(eyes, target);
      // The last frame lands exactly on the target, so a pointer that left leaves the photograph as it was.
      pose.current = settled ? poseFor(target, target) : poseFor(head, eyes);
      renderer.current?.draw(pose.current);
      if (settled) {
        last = 0;
        return;
      }
      frame = requestAnimationFrame(step);
    };
    const wake = () => {
      if (ready && !frame) frame = requestAnimationFrame(step);
    };

    const follow = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const box = canvas.getBoundingClientRect();
      const eye = { x: box.left + (box.width * EYE.x) / EAGLE_W, y: box.top + (box.height * EYE.y) / EAGLE_H };
      const gaze = gazeToward({ x: event.clientX, y: event.clientY }, eye, Math.max(window.innerWidth, window.innerHeight) * 0.35);
      target.x = gaze.x;
      target.y = gaze.y;
      if (ready) setShown(true);
      wake();
    };
    const settle = () => {
      target.x = 0;
      target.y = 0;
      wake();
    };

    const start = () => {
      if (!live) return;
      const made = createGazeRenderer(canvas, image, () => {
        renderer.current = null;
        ready = false;
        setShown(false);
        setCovered(false);
      });
      if (!made) return;
      renderer.current = made;
      ready = true;
      fit();
      if (target.x || target.y) {
        setShown(true);
        wake();
      }
    };

    const cancelIdle = whenIdle(() => {
      if (image.complete) start();
      else image.addEventListener("load", start, { once: true });
    });
    window.addEventListener("pointermove", follow, { passive: true });
    document.documentElement.addEventListener("pointerleave", settle);

    return () => {
      live = false;
      cancelIdle();
      image.removeEventListener("load", start);
      window.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", settle);
      if (frame) cancelAnimationFrame(frame);
      renderer.current?.dispose();
      renderer.current = null;
      fitRef.current = null;
      pose.current = REST;
      setShown(false);
      setCovered(false);
    };
  }, [active]);

  /* Once the surface has faded in over the picture, take the picture away: left underneath it would show the
     head where it was, behind the head where it is. */
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setCovered(true), FADE_MS + 40);
    return () => window.clearTimeout(timer);
  }, [shown]);

  return (
    <div className={active ? "eh-float" : undefined} style={{ position: "absolute", inset: 0 }}>
      <img
        ref={picture}
        src="/assets/eagle.webp"
        alt=""
        style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", visibility: covered ? "hidden" : "visible" }}
      />
      <canvas
        ref={surface}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          opacity: shown ? 1 : 0,
          transition: `opacity ${FADE_MS}ms ease-out`,
        }}
      />
    </div>
  );
}
