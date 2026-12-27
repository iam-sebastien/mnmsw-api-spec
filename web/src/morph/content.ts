import type { ClusterSummary } from "@/components/live/clusterLayout";

/**
 * What the home page's cluster section says. Every number is counted from the status feed the page already holds; nothing
 * is written here that the live page (`/live`) does not already say, in the same words where it can.
 */

/** The live page's own title. */
export const MORPH_TITLE = "The cluster, live.";

export const LIVE_LINK = { label: "Open the live cluster", href: "/live" };

/** The layout is a way to draw a list (components/live/clusterLayout.ts), and the page says so rather than let a place mean something. */
export const PLACE_NOTE = "Points sit by project. Where one stands means nothing else.";

/** Says what the translucent pane is, while it crosses the cloud: it is the front where the solid points turn to wire. */
export const PANE_NOTE = "The pane marks where solid points become wire.";

export const WAITING = "Reading the live feed…";
export const UNREACHABLE = "The live feed is not reachable. Nothing is drawn rather than made up.";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** What the solid half shows: the applications as they are right now. */
export function liveLine(summary: ClusterSummary): string {
  return `${plural(summary.total, "application")}, ${summary.healthy} healthy`;
}

/** What the wire half shows: how the same applications are grouped. */
export function structureLine(summary: ClusterSummary, projects: number): string {
  return `${plural(summary.total, "application")} in ${plural(projects, "project")}`;
}
