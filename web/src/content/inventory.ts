/**
 * Copy for /kubernetes/inventory, the live list of Argo CD applications. Same rules as platform.ts. The list itself
 * is not here: it comes from /api/public/status, which app/public_inventory.py reduces to names and states.
 */
import type { HealthState, PublicApplication, SyncState } from "@/api/status";
import type { Evidence } from "./platform";

export const INVENTORY_PATH = "/kubernetes/inventory";

/** The page's sections, in order: each is an anchor other pages may link to. */
export const INVENTORY_SECTIONS = ["applications", "reading", "limits"] as const;

const K8S = "https://github.com/iam-sebastien/mnmsw-k8s";

/** Argo CD projects, as clusters/homelab/projects describes them. A project not listed here keeps its name. */
export const PROJECTS: Record<string, { title: string; body: string }> = {
  platform: {
    title: "Platform",
    body: "What every application relies on: networking, storage, identity, policy, observability, delivery.",
  },
  workloads: {
    title: "Workloads",
    body: "The application, once per environment, each in its own app-* namespace.",
  },
};

export interface InventoryNote {
  application: string;
  /** The note shows only while the application is in this state. */
  when: { sync?: SyncState; health?: HealthState };
  text: string;
  link?: Evidence;
}

/** Explanations for states that are expected, written when they were. Each shows only while its state is live. */
export const INVENTORY_NOTES: InventoryNote[] = [
  {
    application: "mnmsw-api-spec-prod",
    when: { health: "Degraded" },
    text: "Expected for now: no image has passed QA yet, so production points at a placeholder digest that cannot be pulled.",
    link: { label: "Why production has no image", href: "/ci-cd/run#production" },
  },
];

export function noteFor(application: PublicApplication): InventoryNote | undefined {
  return INVENTORY_NOTES.find((note) => note.application === application.name
    && (note.when.sync === undefined || note.when.sync === application.sync)
    && (note.when.health === undefined || note.when.health === application.health));
}

export interface ReadingItem {
  term: string;
  body: string;
}

export const READING: ReadingItem[] = [
  { term: "Synced", body: "The cluster matches what Git declares for this application." },
  { term: "OutOfSync", body: "Git and the cluster differ: a merged change waits to be applied, or something in the cluster changed. Argo CD shows the difference; it does not guess which side is right." },
  { term: "Healthy", body: "Argo CD's own check passed: for a Deployment, its pods are ready; for a custom resource, what its controller reports." },
  { term: "Degraded or Progressing", body: "Something failed, or has not finished yet. Degraded is never hidden on this page." },
  { term: "Automatic or by hand", body: "Whether Argo CD applies a change from Git by itself, or waits for a person to sync it after reading the difference." },
];

export const INVENTORY_LIMITS: { title: string; body: string }[] = [
  {
    title: "Argo CD's view, not a test",
    body: "Healthy means Argo CD's checks passed. It does not mean a request to the service was answered.",
  },
  {
    title: "As fresh as the last scrape",
    body: "The states come from Argo CD's metrics as Prometheus last read them, cached for a few seconds. This page asks again every 30 seconds.",
  },
  {
    title: "Names and states only",
    body: "The public list leaves out revisions, repositories and what changed. They are in Git, and in Argo CD behind a sign-in.",
  },
];

export const INVENTORY_SOURCES: Evidence[] = [
  { label: "One Application per file", href: `${K8S}/tree/main/clusters/homelab` },
  { label: "The filter on the public list", href: "https://github.com/iam-sebastien/mnmsw-api-spec/blob/main/app/public_inventory.py" },
];
