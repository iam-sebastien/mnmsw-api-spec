import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { PHONE_QUERY, useReducedMotion } from "@/hooks/useMotion";
import { makeStars, place, starCount, twinkle, type Star } from "./stars";
import "./sky.css";

/** A slow twinkle needs no more than this many frames a second. */
const FRAME_MS = 1000 / 24;
const COOL = "214, 228, 240";
const WARM = "214, 189, 145";

/**
 * The night sky, drawn on a canvas that fills its box. By default it is drawn once and holds still. `moving` makes the
 * stars twinkle and drift slowly sideways, and, as the page scrolls, follow it at a fraction of its speed (the larger, nearer
 * stars more, the pinpoints less), so the sky has depth. It idles at 24 frames a second and draws every frame only while
 * the page is scrolling. Nobody who asked for reduced motion gets it, and nor does a phone, where a frame loop would only cost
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
    const began = performance.now();
    let lastScroll = window.scrollY;

    /** `seconds` is the clock the twinkle runs on, `elapsed` how long this sky has been drifting, `scroll` how far the page is scrolled. */
    const draw = (seconds: number, elapsed: number, scroll: number) => {
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        const at = animate ? place(star, elapsed, scroll, width, height) : star;
        context.globalAlpha = animate ? twinkle(star, seconds) : star.alpha;
        context.fillStyle = `rgb(${star.warm ? WARM : COOL})`;
        context.beginPath();
        context.arc(at.x * width, at.y * height, star.r, 0, Math.PI * 2);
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
      const now = performance.now();
      draw(now / 1000, Math.max(0, now - began) / 1000, window.scrollY);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const scroll = window.scrollY;
      // While the page scrolls the sky follows it on every frame; otherwise a slow drift needs no more than 24 a second.
      if (scroll === lastScroll && now - last < FRAME_MS) return;
      last = now;
      lastScroll = scroll;
      draw(now / 1000, Math.max(0, now - began) / 1000, scroll);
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
