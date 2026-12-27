import { ADMISSION_REQUESTS } from "@/content/admission";
import { DRILL_FACTS, DRILL_PATH } from "@/content/drill";
import { EVIDENCE } from "@/content/evidence";
import { PLATFORM_PAGES } from "@/content/platform";
import { INTERVIEW_PATH, interviewStats } from "@/content/interview";
import { RUN_PATH, RUN_TIMING } from "@/content/run";

/**
 * What the home page says beneath its headline. Nothing here is new: each tile shows one figure that the page it links to
 * already publishes, and reads it from the same source file, so a tile cannot drift from the page behind it
 * (night/content.test.ts checks every one).
 */

/** The first words under the headline: the site's own description of itself (About's description, "A homelab run like production"). */
export const TAGLINE = "A homelab run like production";

export const WATCH_ACTION = { label: "Watch a real run", href: "#run" };

export const RUN_FRAME = {
  /** The title of the window, as a file path would read. */
  title: "ci-cd / one real run",
  /** The pipeline-run page's own description. */
  caption: "A real pipeline run, step by step, from merge to a scanned staging environment. The cluster refused it once, and was right to.",
  link: { label: "Read the whole run", href: RUN_PATH },
};

/** The line the camera arrives at after the window: the CI/CD tile's own figure, read from the same field as the tile. */
export function flightLine(): string {
  return `Merge to a scanned staging in ${runTook("Merge to a scanned staging")}`;
}

export const TILES_TITLE = "Six pages, each a click from its source";

/** Under the tiles: the same pages, asked as questions. The count is the page's own. */
export function interviewLink() {
  return { label: "Interview Q&A", detail: `${interviewStats().questions} questions, each answered from these pages`, href: INTERVIEW_PATH };
}

export const CLOSING = {
  title: "Open the real platform",
  /** The environment page's description, shortened to what it opens. */
  body: "Argo CD, Jenkins and Grafana, with the temporary login recruiters are sent.",
};

export interface Tile {
  href: string;
  label: string;
  /** The one figure the page publishes. */
  figure: string;
  /** What the figure counts, in a few words. */
  caption: string;
}

function platformFact(path: string, label: string): string {
  const value = PLATFORM_PAGES.find((page) => page.path === path)?.facts.find((fact) => fact.label === label)?.value;
  if (value === undefined) throw new Error(`No fact "${label}" on ${path}`);
  return value;
}

function drillFact(label: string): string {
  const value = DRILL_FACTS.find((fact) => fact.label === label)?.value;
  if (value === undefined) throw new Error(`No drill fact "${label}"`);
  return value;
}

function runTook(span: string): string {
  const took = RUN_TIMING.find((timing) => timing.span === span)?.took;
  if (took === undefined) throw new Error(`No run timing "${span}"`);
  return took;
}

const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** One tile for each page in the Evidence group, in its order. */
export function tiles(): Tile[] {
  const controlPlanes = Number(platformFact("/kubernetes", "Control-plane nodes"));
  const workers = Number(platformFact("/kubernetes", "Worker nodes"));
  const refused = ADMISSION_REQUESTS.filter((request) => request.verdict === "Refused").length;
  const byHref: Record<string, Omit<Tile, "href" | "label">> = {
    "/kubernetes": { figure: `${controlPlanes + workers} nodes`, caption: `${controlPlanes} control planes, ${workers} workers` },
    "/ci-cd": { figure: runTook("Merge to a scanned staging"), caption: "From merge to a scanned staging" },
    "/devsecops": { figure: `${refused} of ${ADMISSION_REQUESTS.length} refused`, caption: `${WORDS[ADMISSION_REQUESTS.length]} requests sent to the real cluster` },
    "/observability": {
      figure: "3 signals",
      caption: [platformFact("/observability", "Metrics"), platformFact("/observability", "Logs"), platformFact("/observability", "Traces")].join(", "),
    },
    "/live": { figure: "Live", caption: "Every application, drawn in 3D from the status feed" },
    [DRILL_PATH]: { figure: drillFact("Restored"), caption: "A Velero backup, restored beside the original" },
  };
  return EVIDENCE.map((link) => {
    const tile = byHref[link.href];
    if (!tile) throw new Error(`No tile for ${link.href}`);
    return { href: link.href, label: link.label, ...tile };
  });
}
