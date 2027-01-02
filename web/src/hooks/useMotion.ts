import { useEffect, useState } from "react";
import { useMediaQuery } from "./useMediaQuery";
import { useMotionPaused } from "./motionPreference";

/** Where the site stops treating the window as a desktop: the 3D objects and the large clips both start from here. */
export const PHONE_QUERY = "(max-width: 600px)";

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/** The visitor asked for less data, or the connection is slow enough that a clip of several megabytes would not arrive in time. */
export function slowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!connection) return false;
  return connection.saveData === true || ["slow-2g", "2g", "3g"].includes(connection.effectiveType ?? "");
}

/**
 * Whether to leave out the large background clips: on a phone, with Save-Data on, or on a slow connection. The still
 * picture each clip starts from stays, and the words arrive at once, so the page reads the same without the motion.
 */
export function useLiteMedia(): boolean {
  const phone = useMediaQuery(PHONE_QUERY);
  return phone || slowConnection();
}

/**
 * Whether everything that moves by itself should stand still: the device asks for reduced motion, or the visitor paused motion on the
 * page (hooks/motionPreference.ts). Each part that moves keeps one check, this one.
 */
export function useReducedMotion(): boolean {
  const paused = useMotionPaused();
  const asked = useDeviceReducedMotion();
  return asked || paused;
}

/** The operating system's "reduce motion" setting alone. */
export function useDeviceReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

/** The ported liquid-metal shader is GLSL ES 3.0, so it needs a WebGL2 context, not just WebGL. */
export function webgl2Available(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (typeof window.WebGL2RenderingContext === "undefined") return false;
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

export function webglAvailable(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches) return false;

  const memory = (window.navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof memory === "number" && memory <= 4) return false;

  if (typeof window.WebGLRenderingContext === "undefined" && typeof window.WebGL2RenderingContext === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const options: WebGLContextAttributes = { powerPreference: "low-power", antialias: false };
    return Boolean(canvas.getContext("webgl2", options) || canvas.getContext("webgl", options));
  } catch {
    return false;
  }
}
