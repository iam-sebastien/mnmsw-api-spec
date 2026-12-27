import { useEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useMotion";
import "./cursor.css";

/** A mouse or trackpad that can hover. A touch screen, a pen or a keyboard-only visitor gets no ring. */
export const FINE_POINTER = "(hover: hover) and (pointer: fine)";
/** What the ring swells over: anything the visitor can press. */
export const INTERACTIVE = "a, button, summary, input, select, textarea, label, [role='button'], [role='tab'], [tabindex]:not([tabindex='-1'])";
/** How much of the remaining distance the ring covers each frame: it trails the mouse a little, and catches up when the mouse stops. */
const EASE = 0.2;
const SETTLED = 0.1;

/**
 * A thin ring that trails the mouse and swells over links and buttons. It sits beside the real cursor, never in place of
 * it: the pointer is still the pointer, with its own shape for text and links, and the ring is decoration (hidden from
 * assistive technology, never in the way of a click). It is not drawn for touch, with reduced motion, or in forced
 * colours; it moves by writing one transform, not React state; and it asks for frames only while it is catching up.
 */
export function CursorRing() {
  const ring = useRef<HTMLDivElement>(null);
  const fine = useMediaQuery(FINE_POINTER);
  const reduced = useReducedMotion();
  const active = fine && !reduced;

  useEffect(() => {
    const element = ring.current;
    if (!active || !element) return;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;
    let frame = 0;
    let seen = false;

    const step = () => {
      x += (targetX - x) * EASE;
      y += (targetY - y) * EASE;
      element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = Math.abs(targetX - x) > SETTLED || Math.abs(targetY - y) > SETTLED ? requestAnimationFrame(step) : 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!seen) {
        seen = true;
        x = targetX;
        y = targetY;
        element.dataset.shown = "true";
      }
      element.dataset.hot = String(event.target instanceof Element && event.target.closest(INTERACTIVE) !== null);
      if (!frame) frame = requestAnimationFrame(step);
    };
    const hide = () => {
      seen = false;
      element.dataset.shown = "false";
    };

    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, [active]);

  if (!active) return null;
  return <div ref={ring} className="cursor-ring" aria-hidden="true" data-shown="false" data-hot="false" />;
}
