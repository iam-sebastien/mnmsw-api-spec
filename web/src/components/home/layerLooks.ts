import type { LayerId } from "@/content/layers";

/** How each layer's body looks, in the WebGL orbit and in the CSS fallback. Muted on purpose: one accent colour. */
export interface LayerLook {
  base: string;
  shade: string;
  rim: string;
  /** Latitude bands across the surface, and how much noise bends them. */
  bands: number;
  warp: number;
  /** A detail that says what the layer is: the seven nodes, the delivery loop, the admission boundary, and so on. */
  accent: "nodes" | "stream" | "ring" | "cage" | "strata" | "pulse";
}

export const LAYER_LOOKS: Record<LayerId, LayerLook> = {
  foundation: { base: "#99a1a8", shade: "#262c32", rim: "#cfd8e0", bands: 5, warp: 1.6, accent: "nodes" },
  traffic: { base: "#47658a", shade: "#0e1828", rim: "#9cbbe0", bands: 9, warp: 0.9, accent: "stream" },
  delivery: { base: "#d3c09a", shade: "#4f412c", rim: "#f3e4c4", bands: 13, warp: 0.55, accent: "ring" },
  security: { base: "#e2e5e8", shade: "#5f666c", rim: "#ffffff", bands: 3, warp: 2.4, accent: "cage" },
  data: { base: "#8c6c54", shade: "#24180f", rim: "#dcbb9e", bands: 18, warp: 0.35, accent: "strata" },
  signals: { base: "#628a85", shade: "#132426", rim: "#acd5ce", bands: 7, warp: 1.9, accent: "pulse" },
};
