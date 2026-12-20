/** Which object belongs to which pillar. No three.js in here: the home page imports this, the 3D code loads later. */

export type PillarKind = "helm" | "container" | "padlock" | "dial";

/** The pillars on the home page. Keep in step with PLATFORM_PAGES. */
export const KIND_BY_PATH: Record<string, PillarKind> = {
  "/kubernetes": "helm",
  "/ci-cd": "container",
  "/devsecops": "padlock",
  "/observability": "dial",
};

/** What a person turning the object would call it. */
export const KIND_NOUN: Record<PillarKind, string> = {
  helm: "helm",
  container: "container",
  padlock: "padlock",
  dial: "gauge",
};
