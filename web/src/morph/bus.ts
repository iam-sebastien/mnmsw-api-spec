/**
 * How the scroll position reaches the drawing. The page writes the progress on every scroll; the scene, which draws only
 * when asked to, registers a wake-up call and is asked each time the number changes. Nothing here is React state, so a scroll
 * never re-renders the page.
 */
export function createBus(initial = 0) {
  let progress = initial;
  let wake: (() => void) | null = null;
  return {
    progress: () => progress,
    set(next: number) {
      if (next === progress) return;
      progress = next;
      wake?.();
    },
    /** Called by the scene once it exists; returns the call that lets go of it. */
    attach(callback: () => void) {
      wake = callback;
      return () => {
        if (wake === callback) wake = null;
      };
    },
  };
}

export type MorphBus = ReturnType<typeof createBus>;
