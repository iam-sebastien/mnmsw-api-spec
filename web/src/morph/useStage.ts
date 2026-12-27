import { useEffect, useRef, useState, type RefObject } from "react";
import { createEaser } from "@/sky/ease";
import { stageProgress } from "./morphMath";

/**
 * Reports how far the page is through a pinned stage, on every scroll and resize, one measurement each. It changes no
 * React state: the caller writes what it needs straight to the drawing and the DOM. With a mouse or trackpad the figure it
 * reports is eased (sky/ease.ts) so a wheel's steps become one glide of the front across the cloud; on a touch screen it is
 * the position as it is.
 */
export function useStageProgress(stage: RefObject<HTMLElement | null>, enabled: boolean, onProgress: (progress: number) => void) {
  const latest = useRef(onProgress);
  useEffect(() => {
    latest.current = onProgress;
  });

  useEffect(() => {
    const element = stage.current;
    if (!enabled || !element) return;
    let last = Number.NaN;
    const report = (progress: number) => {
      // The ends are always shown exactly, however close the last figure was: the first and last tenth of the stage hold still.
      if (Number.isNaN(last) || Math.abs(progress - last) >= 0.0005 || ((progress === 0 || progress === 1) && progress !== last)) {
        last = progress;
        latest.current(progress);
      }
    };
    // About a pixel and a half of the stage: closer than that changes nothing a visitor can see.
    const easer = createEaser(report, { epsilon: 0.001 });
    const measure = (jump: boolean) => {
      const box = element.getBoundingClientRect();
      easer.to(stageProgress(box.top, box.height, window.innerHeight), jump);
    };
    const scroll = () => measure(false);
    const resize = () => {
      last = Number.NaN;
      measure(true);
    };
    measure(true);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      easer.stop();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", resize);
    };
  }, [stage, enabled]);
}

/**
 * Whether the element is within a screen or two of the window, so the heavy part (a graphics context and its code) is
 * fetched shortly before it is wanted and let go of when the visitor has long left it. Where the browser cannot observe,
 * it is simply near.
 */
export function useNear(element: RefObject<HTMLElement | null>, enabled: boolean, margin = "150% 0px") {
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const target = element.current;
    if (!enabled || !target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => setNear(entries.some((entry) => entry.isIntersecting)), { rootMargin: margin });
    observer.observe(target);
    return () => observer.disconnect();
  }, [element, enabled, margin]);
  return near;
}
