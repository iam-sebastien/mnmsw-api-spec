/**
 * The title and description each page gives a browser tab, a bookmark, a search result and a link preview.
 *
 * Every description repeats something the page itself says, so it makes no claim that the page does not: the four
 * platform pages reuse their own lede, and the rest are one sentence from the page's heading and sections.
 * web/index.html carries the home description for visitors and crawlers that never run the script; a test keeps the two equal.
 */
import { platformPage } from "./platform";
import { RUN_PATH } from "./run";
import { ADMISSION_PATH } from "./admission";
import { DRILL_PATH } from "./drill";
import { INVENTORY_PATH } from "./inventory";
import { WALKTHROUGH_PATH } from "./walkthrough";
import { INTERVIEW_PATH } from "./interview";
import { NOTES_PATH } from "./notes";

export interface PageMeta {
  title: string;
  description: string;
}

const SITE = "Sebastien";

export const HOME_META: PageMeta = {
  title: `${SITE} | Platform Engineer`,
  description: "A platform engineer's homelab, run like production: Kubernetes on Proxmox, GitOps delivery and observability, each a click from its source.",
};

const PAGES: Record<string, PageMeta> = {
  "/architecture": {
    title: `Architecture | ${SITE}`,
    description: "The whole cluster on one page: the stack it runs on, how a change travels through it, and the public file behind every box.",
  },
  "/live": {
    title: `The cluster, live | ${SITE}`,
    description: "Each application running in the cluster right now, drawn in 3D from the live status feed.",
  },
  "/about": {
    title: `About | ${SITE}`,
    description: "A homelab run like production, and the skills behind it.",
  },
  "/resume": {
    title: `Resume | ${SITE}`,
    description: "Sebastien Atemnkeng's resume: experience, the platform engineering project, technical skills and education.",
  },
  "/environment": {
    title: `Explore environment | ${SITE}`,
    description: "Open the platform's real services, such as Argo CD, Jenkins and Grafana, with the temporary login recruiters are sent.",
  },
  [RUN_PATH]: {
    title: `One commit, merge to staging | ${SITE}`,
    description: "A real pipeline run, step by step, from merge to a scanned staging environment. The cluster refused it once, and was right to.",
  },
  [ADMISSION_PATH]: {
    title: `The cluster says no | ${SITE}`,
    description: "Four requests sent to the real cluster and its answers as given: which it refused, which it admitted, and what decided each.",
  },
  [INVENTORY_PATH]: {
    title: `Everything it runs | ${SITE}`,
    description: "Every application Argo CD runs, as a live list of names and states.",
  },
  [DRILL_PATH]: {
    title: `Restore drill | ${SITE}`,
    description: "A Velero backup, restored beside the original and compared with it.",
  },
  [INTERVIEW_PATH]: {
    title: `Interview Q&A | ${SITE}`,
    description: "Questions an interviewer would ask about this platform, each answered in the words of the page that already says it.",
  },
  [NOTES_PATH]: {
    title: `Interview notes | ${SITE}`,
    description: "Interview notes added as files, read in the visitor's own browser and kept there; nothing is sent to the server.",
  },
  [WALKTHROUGH_PATH]: {
    title: `Inside the consoles | ${SITE}`,
    description: "Screenshots of the Argo CD, Jenkins and Grafana consoles, taken from the running platform.",
  },
  "/dashboard": {
    title: `Operations | ${SITE}`,
    description: "Private operations dashboard, available on the tailnet only.",
  },
};

const NOT_FOUND: PageMeta = {
  title: `Page not found | ${SITE}`,
  description: "This route is not part of the lab.",
};

/** A platform page's lede starts in the middle of a sentence ("kubeadm on Proxmox…"), so the description begins with a capital. */
function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The title and description for a route that App has already resolved (aliases applied, trailing slash removed). */
export function pageMeta(path: string): PageMeta {
  if (path === "/") return HOME_META;
  const page = PAGES[path];
  if (page) return page;
  const platform = platformPage(path);
  if (platform) return { title: `${platform.navLabel} | ${SITE}`, description: capitalised(platform.lede) };
  return NOT_FOUND;
}
