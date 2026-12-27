import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { PHONE_QUERY, useReducedMotion } from "@/hooks/useMotion";
import { makeStars, starCount, twinkle, type Star } from "./stars";
import "./sky.css";

/** A slow twinkle needs no more than this many frames a second. */
const FRAME_MS = 1000 / 24;
const COOL = "214, 228, 240";
const WARM = "214, 189, 145";

/**
 * The night sky, drawn on a canvas that fills its box. By default it is drawn once and holds still. `moving` makes the
 * stars twinkle, but not for anyone who asked for reduced motion, and not on a phone, where a frame loop would only cost
 * battery: they get the still sky. A slow connection or Save-Data does not stop it, because it downloads nothing (that is
 * why it does not follow the rule that skips the large clips). It is decoration, so it is hidden from assistive technology
 * and never takes a click.
 */
export function Starfield({ fixed = false, moving = false }: { fixed?: boolean; moving?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const phone = useMediaQuery(PHONE_QUERY);
  const animate = moving && !reduced && !phone;

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    let stars: Star[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const draw = (seconds: number) => {
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        context.globalAlpha = animate ? twinkle(star, seconds) : star.alpha;
        context.fillStyle = `rgb(${star.warm ? WARM : COOL})`;
        context.beginPath();
        context.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const size = () => {
      const box = element.getBoundingClientRect();
      width = Math.max(1, Math.round(box.width));
      height = Math.max(1, Math.round(box.height));
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      stars = makeStars(starCount(width, height));
      draw(performance.now() / 1000);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      last = now;
      draw(now / 1000);
    };

    size();
    if (animate) frame = requestAnimationFrame(tick);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(size);
    observer?.observe(element);
    if (!observer) window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", size);
    };
  }, [animate]);

  return <canvas ref={canvas} className={`night-sky${fixed ? " night-sky--fixed" : ""}`} aria-hidden="true" />;
}
