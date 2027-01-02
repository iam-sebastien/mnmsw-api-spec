import { useSyncExternalStore } from "react";

/**
 * The visitor's own "pause motion" switch (components/MotionToggle.tsx), for anything that moves by itself for longer than five
 * seconds: the stars, the strip of book names, the typed word and the recorded run. It is the operating system's "reduce motion" setting, held by the page instead, so it is one more way to reach
 * the same still page, and every part that already stands still for that setting stands still for this one (useReducedMotion in
 * hooks/useMotion.ts reads it). It lasts, in this browser only, until it is turned off.
 *
 * "still" is on <html data-motion="still"> too, because the few CSS loops that run for ever (styles.css, "Motion, paused") cannot read
 * a script's state.
 */
export const MOTION_KEY = "bashdojo.motion";

const listeners = new Set<() => void>();

function stored(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(MOTION_KEY) === "still";
  } catch {
    return false;
  }
}

let paused = stored();

function apply(): void {
  if (typeof document === "undefined") return;
  if (paused) document.documentElement.dataset.motion = "still";
  else delete document.documentElement.dataset.motion;
}
apply();

export function isMotionPaused(): boolean {
  return paused;
}

export function setMotionPaused(next: boolean): void {
  if (next === paused) return;
  paused = next;
  try {
    // Only this one key is written or removed; nothing else the page keeps in the browser is touched.
    if (next) localStorage.setItem(MOTION_KEY, "still");
    else localStorage.removeItem(MOTION_KEY);
  } catch {
    // Private windows can refuse storage: the switch still works for this visit.
  }
  apply();
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Whether the visitor has paused motion. Re-renders whoever reads it when it changes. */
export function useMotionPaused(): boolean {
  return useSyncExternalStore(subscribe, isMotionPaused, () => false);
}
