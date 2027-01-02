import { useEffect, useState } from "react";
import { SPREAD_QUERY } from "./layout";

export function useViewport() {
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    const resize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  return size;
}

/** Two pages open on a wide screen, one on everything narrower. */
export function useTwoPage() {
  const read = () => (typeof window.matchMedia === "function" ? window.matchMedia(SPREAD_QUERY).matches : window.innerWidth >= 1100);
  const [twoPage, setTwoPage] = useState(read);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      const resize = () => setTwoPage(window.innerWidth >= 1100);
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }
    const query = window.matchMedia(SPREAD_QUERY);
    const change = () => setTwoPage(query.matches);
    query.addEventListener("change", change);
    change();
    return () => query.removeEventListener("change", change);
  }, []);
  return twoPage;
}

/**
 * Whether the page may turn and the lines may move: the reader's own Motion setting, and never against the system's reduced-motion
 * setting. Without matchMedia (the tests' jsdom) nothing moves, so a turn there is just the next page.
 */
export function motionAllowed(choice: "animated" | "still"): boolean {
  if (choice === "still" || typeof window.matchMedia !== "function") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
