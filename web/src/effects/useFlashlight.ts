import { useEffect } from "react";

/** Distance, in CSS pixels, within which a card still catches the light. Keep in step with --fl-radius in flashlight.css. */
export const FLASHLIGHT_RADIUS = 255;

const CARD_SELECTOR = "[data-flashlight]";

interface FlashlightOptions {
  root?: ParentNode;
  radius?: number;
}

/**
 * One pointer lights a whole group of cards. In a gap, the two facing borders catch the same light, because each card
 * is given the pointer's position in its own coordinates, unclamped: outside the card they are negative, or past its
 * edge, and the radial gradient on the nearest rim lands on the right part of the border.
 *
 * The listener is on the document, at most one frame is scheduled per burst of events, and every rectangle is read
 * before any style is written. Touch input never lights anything; the resting border stays.
 */
export function attachFlashlight({ root = document, radius = FLASHLIGHT_RADIUS }: FlashlightOptions = {}): () => void {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(CARD_SELECTOR));
  if (cards.length === 0 || prefersForcedColors()) return () => {};

  const visible = new Set<HTMLElement>();
  const lit = new Set<HTMLElement>();
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;

  const unlight = (card: HTMLElement) => {
    delete card.dataset.lit;
    lit.delete(card);
  };

  const run = () => {
    frame = 0;
    const current = pointer;
    if (!current) {
      lit.forEach(unlight);
      return;
    }
    const nearby = Array.from(visible);
    const rects = nearby.map((card) => card.getBoundingClientRect());
    nearby.forEach((card, index) => {
      const rect = rects[index];
      const x = current.x - rect.left;
      const y = current.y - rect.top;
      const dx = Math.max(0, -x, x - rect.width);
      const dy = Math.max(0, -y, y - rect.height);
      if (Math.hypot(dx, dy) >= radius) {
        if (lit.has(card)) unlight(card);
        return;
      }
      card.style.setProperty("--fx", `${x.toFixed(1)}px`);
      card.style.setProperty("--fy", `${y.toFixed(1)}px`);
      card.dataset.lit = "true";
      lit.add(card);
    });
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(run);
  };

  const clear = () => {
    pointer = null;
    schedule();
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    pointer = { x: event.clientX, y: event.clientY };
    schedule();
  };
  const onCancel = () => clear();
  const onLeave = (event: MouseEvent) => {
    if (!event.relatedTarget) clear();
  };

  // A card near the viewport edge can still be lit by a pointer just inside it, so the margin is the radius.
  let observer: IntersectionObserver | undefined;
  if (typeof IntersectionObserver === "undefined") {
    cards.forEach((card) => visible.add(card));
  } else {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const card = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            visible.add(card);
          } else {
            visible.delete(card);
            if (lit.has(card)) unlight(card);
          }
        }
        schedule();
      },
      { rootMargin: `${radius}px` },
    );
    cards.forEach((card) => observer?.observe(card));
  }

  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointercancel", onCancel);
  document.addEventListener("mouseout", onLeave);
  window.addEventListener("blur", clear);
  // Under a stationary pointer the cards move; recompute.
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);

  return () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointercancel", onCancel);
    document.removeEventListener("mouseout", onLeave);
    window.removeEventListener("blur", clear);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    observer?.disconnect();
    if (frame) cancelAnimationFrame(frame);
    lit.forEach(unlight);
  };
}

function prefersForcedColors(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(forced-colors: active)").matches;
}

/** Call once from a page that renders `[data-flashlight]` cards; the cards must exist when the effect runs. */
export function useFlashlight(): void {
  useEffect(() => attachFlashlight(), []);
}
