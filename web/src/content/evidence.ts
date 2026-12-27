import { DRILL_PATH } from "./drill";
import { WALKTHROUGH_PATH, walkthroughReady } from "./walkthrough";

/**
 * The pages that show the platform working, as one list for both headers' "Evidence" group. Each already exists, and each is
 * also reached from the page before it (the four platform pages from Architecture, the live cluster from Architecture and the
 * restore drill from Live): the menu does not replace those links, it puts them one click from any page. A page one level
 * under one of these (the pipeline run under CI/CD, the admission demo under DevSecOps, the application list under
 * Kubernetes) is reached from its parent, and marks its parent as the current section.
 */
export const EVIDENCE_LABEL = "Evidence";

export interface EvidenceLink {
  href: string;
  label: string;
}

export const EVIDENCE: readonly EvidenceLink[] = [
  { href: "/kubernetes", label: "Kubernetes" },
  { href: "/ci-cd", label: "CI/CD & GitOps" },
  { href: "/devsecops", label: "DevSecOps" },
  { href: "/observability", label: "Observability" },
  { href: "/live", label: "The cluster, live" },
  { href: DRILL_PATH, label: "A restore drill" },
];

/** The six, and the walkthrough of the three consoles after them once it has screenshots (content/walkthrough.ts). */
export function evidenceLinks(): readonly EvidenceLink[] {
  return walkthroughReady() ? [...EVIDENCE, { href: WALKTHROUGH_PATH, label: "Inside the consoles" }] : EVIDENCE;
}

/** The current page is "page"; a page under a link's address marks that link as the section, "true". */
export function evidenceCurrent(path: string, href: string): "page" | "true" | undefined {
  return path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined;
}

export function inEvidence(path: string): boolean {
  return evidenceLinks().some((link) => evidenceCurrent(path, link.href));
}
