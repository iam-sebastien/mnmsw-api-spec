import { useEffect, useRef } from "react";

/**
 * Tells the caller if the browser takes the graphics context away from the canvas (a driver reset, too many contexts open
 * on the page). It listens only while the scene is on the page: when the scene leaves, the library gives its context back
 * on purpose, and that must not be taken for a failure.
 */
export function useContextLoss(canvas: HTMLElement | null | undefined, onLost: () => void) {
  const latest = useRef(onLost);
  useEffect(() => {
    latest.current = onLost;
  });

  useEffect(() => {
    if (!canvas) return;
    const lost = (event: Event) => {
      // Without this the browser never offers the context back.
      event.preventDefault();
      latest.current();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas]);
}
