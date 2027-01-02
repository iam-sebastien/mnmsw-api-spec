export type SourceHealth = "healthy" | "degraded" | "unavailable";
export type ReviewerServiceId = "argocd" | "jenkins" | "grafana" | "homepage";

export interface ReviewerServiceLink {
  id: ReviewerServiceId;
  label: string;
  href: string;
}

export interface OperationsOverview {
  checked_at: string | null;
  sources: Record<"kubernetes" | "argocd" | "workloads" | "prometheus", SourceHealth>;
  nodes: Array<{ name: string; ready: boolean; version: string | null }>;
  applications: Array<{
    name: string;
    namespace: string | null;
    health: string | null;
    sync: string | null;
    revision: string | null;
  }>;
  workloads: Array<{
    name: string;
    namespace: string;
    desired: number;
    ready: number;
    available: number;
    updated: number;
  }>;
  pods: Array<{ name: string; namespace: string; phase: string | null; restarts: number }>;
  metrics: { cpu_cores?: number; memory_bytes?: number };
  integrations: { jenkins: string };
  reviewer_links: ReviewerServiceLink[];
}

const HEALTH = new Set<SourceHealth>(["healthy", "degraded", "unavailable"]);
const REVIEWER_SERVICE_LABELS: Record<ReviewerServiceId, string> = {
  argocd: "Argo CD",
  jenkins: "Jenkins",
  grafana: "Grafana",
  homepage: "Homepage",
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function nullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function nonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parseNodes(value: unknown): OperationsOverview["nodes"] | null {
  if (!Array.isArray(value)) return null;
  const nodes = [];
  for (const item of value) {
    if (!record(item) || !nonEmptyString(item.name) || typeof item.ready !== "boolean"
        || !nullableString(item.version)) return null;
    nodes.push({ name: item.name, ready: item.ready, version: item.version });
  }
  return nodes;
}

function parseApplications(value: unknown): OperationsOverview["applications"] | null {
  if (!Array.isArray(value)) return null;
  const applications = [];
  for (const item of value) {
    if (!record(item) || !nonEmptyString(item.name) || !nullableString(item.namespace)
        || !nullableString(item.health) || !nullableString(item.sync) || !nullableString(item.revision)) return null;
    applications.push({
      name: item.name,
      namespace: item.namespace,
      health: item.health,
      sync: item.sync,
      revision: item.revision,
    });
  }
  return applications;
}

function parseWorkloads(value: unknown): OperationsOverview["workloads"] | null {
  if (!Array.isArray(value)) return null;
  const workloads = [];
  for (const item of value) {
    if (!record(item) || !nonEmptyString(item.name) || !nonEmptyString(item.namespace)
        || !nonNegativeInteger(item.desired) || !nonNegativeInteger(item.ready)
        || !nonNegativeInteger(item.available) || !nonNegativeInteger(item.updated)) return null;
    workloads.push({
      name: item.name,
      namespace: item.namespace,
      desired: item.desired,
      ready: item.ready,
      available: item.available,
      updated: item.updated,
    });
  }
  return workloads;
}

function parsePods(value: unknown): OperationsOverview["pods"] | null {
  if (!Array.isArray(value)) return null;
  const pods = [];
  for (const item of value) {
    if (!record(item) || !nonEmptyString(item.name) || !nonEmptyString(item.namespace)
        || !nullableString(item.phase) || !nonNegativeInteger(item.restarts)) return null;
    pods.push({ name: item.name, namespace: item.namespace, phase: item.phase, restarts: item.restarts });
  }
  return pods;
}

function parseReviewerLinks(value: unknown): OperationsOverview["reviewer_links"] {
  if (!Array.isArray(value)) return [];
  const links: OperationsOverview["reviewer_links"] = [];
  for (const item of value) {
    if (!record(item) || typeof item.id !== "string"
        || !Object.prototype.hasOwnProperty.call(REVIEWER_SERVICE_LABELS, item.id)
        || !nonEmptyString(item.href)) continue;
    let url: URL;
    try {
      url = new URL(item.href);
    } catch {
      continue;
    }
    const id = item.id as ReviewerServiceId;
    // The authenticated API enforces exact service origins; keep internal hostnames out of the public bundle.
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) continue;
    links.push({ id, label: REVIEWER_SERVICE_LABELS[id], href: url.href });
  }
  return links;
}

export function parseOperationsOverview(value: unknown): OperationsOverview | null {
  if (!record(value) || !record(value.sources) || !record(value.metrics) || !record(value.integrations)) return null;
  const checkedAt = value.checked_at;
  if (checkedAt !== null && (typeof checkedAt !== "string" || !Number.isFinite(Date.parse(checkedAt)))) return null;

  const sources = {} as OperationsOverview["sources"];
  for (const source of ["kubernetes", "argocd", "workloads", "prometheus"] as const) {
    const state = value.sources[source];
    if (typeof state !== "string" || !HEALTH.has(state as SourceHealth)) return null;
    sources[source] = state as SourceHealth;
  }

  const nodes = parseNodes(value.nodes);
  const applications = parseApplications(value.applications);
  const workloads = parseWorkloads(value.workloads);
  const pods = parsePods(value.pods);
  const jenkins = value.integrations.jenkins;
  if (!nodes || !applications || !workloads || !pods || !nonEmptyString(jenkins)) return null;

  const metrics: OperationsOverview["metrics"] = {};
  for (const key of ["cpu_cores", "memory_bytes"] as const) {
    const metric = value.metrics[key];
    if (metric === undefined) continue;
    if (typeof metric !== "number" || !Number.isFinite(metric) || metric < 0) return null;
    metrics[key] = metric;
  }

  return {
    checked_at: checkedAt,
    sources,
    nodes,
    applications,
    workloads,
    pods,
    metrics,
    integrations: { jenkins },
    reviewer_links: parseReviewerLinks(value.reviewer_links),
  };
}
