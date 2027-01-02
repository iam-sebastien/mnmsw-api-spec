/** The browser's storage, or nothing where it is switched off (some private windows throw on the first touch). */
export function getStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
