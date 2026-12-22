import type { PublicApplication } from "@/api/status";

export type Tone = "good" | "warn" | "none";

export interface NodeHealth {
  tone: Tone;
  /** The Argo CD applications behind the box that the status feed lists, with their states. */
  apps: PublicApplication[];
}

/** A box is "good" when every application behind it is synced and healthy; the feed decides, never the page. */
export function healthOf(names: string[] | undefined, applications: PublicApplication[] | undefined): NodeHealth {
  if (!names || !applications) return { tone: "none", apps: [] };
  const apps = applications.filter((application) => names.includes(application.name));
  if (apps.length === 0) return { tone: "none", apps: [] };
  const fine = apps.every((application) => application.sync === "Synced" && application.health === "Healthy");
  return { tone: fine ? "good" : "warn", apps };
}

export function describeHealth(health: NodeHealth): string {
  if (health.tone === "none") return "";
  return health.tone === "good" ? "All its applications are synced and healthy." : "At least one of its applications needs attention.";
}
