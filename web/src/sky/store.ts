/**
 * What the sky is told. The page does not re-render for any of this: a scroll handler writes two numbers here, the canvas
 * reads them on its next frame, and nothing else in React hears about it. `progress` is the flight (0 the cabin wall, 1 open
 * sky), `dim` pulls the open sky down for reading, and `drift` is how far the page has been scrolled since the flight ended
 * (the cloud deck streams by that much); every page that has no flight leaves progress and dim at 1 and drift at 0.
 */
export interface SkyState {
  progress: number;
  dim: number;
  drift: number;
  /** The graphics context was lost after the page loaded, so the sky gives way to the stars and the flight stands down. */
  lost: boolean;
}

export const sky: SkyState = { progress: 1, dim: 1, drift: 0, lost: false };

const listeners = new Set<() => void>();

export function setSky(next: Partial<SkyState>): void {
  const merged = { ...sky, ...next };
  if (merged.progress === sky.progress && merged.dim === sky.dim && merged.drift === sky.drift && merged.lost === sky.lost) return;
  Object.assign(sky, merged);
  for (const listener of listeners) listener();
}

/** Calls back after every change; returns the way to stop. It is also the subscription `useSyncExternalStore` wants. */
export function onSky(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
