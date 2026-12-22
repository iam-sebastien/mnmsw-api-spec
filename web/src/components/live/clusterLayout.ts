import type { HealthState, PublicApplication, SyncState } from "@/api/status";

/** One application as a point in space. Positions are in scene units, centred on the origin. */
export interface ClusterPoint {
  index: number;
  name: string;
  project: string;
  sync: SyncState;
  health: HealthState;
  position: [number, number, number];
  /** Where its project's centre is, so a faint line can join them. */
  anchor: [number, number, number];
}

export interface ClusterGroup {
  project: string;
  centre: [number, number, number];
  members: number[];
}

export interface ClusterLayout {
  points: ClusterPoint[];
  groups: ClusterGroup[];
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** A stable number in [0, 1) for a name, so a point keeps its place from one refresh to the next. */
export function unit(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 10000) / 10000;
}

/** n points spread evenly over a unit sphere (a Fibonacci lattice). */
function fibonacci(count: number, index: number): [number, number, number] {
  if (count === 1) return [0, 0, 0];
  const y = 1 - (index / (count - 1)) * 2;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const angle = GOLDEN_ANGLE * index;
  return [Math.cos(angle) * ring, y, Math.sin(angle) * ring];
}

/** How far a project's applications reach from its centre. */
function shellRadius(members: number): number {
  return 0.45 + 0.2 * Math.sqrt(members);
}

function placeProject(count: number, index: number, spread: number, widest: number): [number, number, number] {
  if (count <= 1) return [0, 0, 0];
  if (count <= 6) {
    // Neighbours on the ring stand just clear of each other, whatever their size: the chord between two of them is
    // twice the widest shell plus a gap.
    const ring = Math.max(widest + 0.25, (widest * 2 + 0.5) / (2 * Math.sin(Math.PI / count)));
    const angle = (index / count) * Math.PI * 2 + 0.6;
    return [Math.cos(angle) * ring * 1.3, (index % 2 === 0 ? 0.3 : -0.3) * ring, Math.sin(angle) * ring * 0.8];
  }
  const [x, y, z] = fibonacci(count, index);
  return [x * spread * 1.75, y * spread * 0.62, z * spread];
}

/**
 * Projects sit on a wide ring or sphere, each application on a small shell around its project's centre. Nothing here is
 * measured: it is only a way to draw a list, so the order is the data's (by project size, then by name).
 */
export function layoutCluster(applications: PublicApplication[]): ClusterLayout {
  const byProject = new Map<string, PublicApplication[]>();
  for (const application of applications) {
    const key = application.project ?? "other";
    byProject.set(key, [...(byProject.get(key) ?? []), application]);
  }
  const projects = [...byProject.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));

  const points: ClusterPoint[] = [];
  const groups: ClusterGroup[] = [];
  const spread = projects.length <= 1 ? 0 : 3.1;
  const widest = Math.max(...projects.map(([, members]) => shellRadius(members.length)));

  projects.forEach(([project, members], projectIndex) => {
    // A few projects stand round a wide ring; many spread over a sphere. Either way it is wider than tall, because the
    // stage is a wide box and a round cloud would leave its sides empty.
    const centre = placeProject(projects.length, projectIndex, spread, widest);
    const radius = shellRadius(members.length);
    const sorted = [...members].sort((a, b) => a.name.localeCompare(b.name));
    const memberIndexes: number[] = [];
    sorted.forEach((application, memberIndex) => {
      const [x, y, z] = fibonacci(sorted.length, memberIndex);
      const reach = radius * (0.72 + 0.28 * unit(application.name));
      const index = points.length;
      memberIndexes.push(index);
      points.push({
        index,
        name: application.name,
        project,
        sync: application.sync,
        health: application.health,
        position: [centre[0] + x * reach, centre[1] + y * reach, centre[2] + z * reach],
        anchor: centre,
      });
    });
    groups.push({ project, centre, members: memberIndexes });
  });

  // Turn the cloud about the middle of what is drawn, not about where the first project happened to be placed.
  const mid = [0, 1, 2].map((axis) => {
    const values = points.map((point) => point.position[axis] as number);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
  const shift = (position: [number, number, number]): [number, number, number] => [position[0] - mid[0]!, position[1] - mid[1]!, position[2] - mid[2]!];
  for (const point of points) {
    point.position = shift(point.position);
    point.anchor = shift(point.anchor);
  }
  for (const group of groups) group.centre = shift(group.centre);

  return { points, groups };
}

export type HealthTone = "good" | "warn" | "bad" | "idle";

export function toneOf(health: HealthState): HealthTone {
  if (health === "Healthy") return "good";
  if (health === "Progressing") return "warn";
  if (health === "Degraded" || health === "Missing") return "bad";
  return "idle";
}

export const TONE_COLOUR: Record<HealthTone, string> = {
  good: "#86aaa6",
  warn: "#d6bd91",
  bad: "#c98787",
  idle: "#8a97a4",
};

export interface ClusterSummary {
  total: number;
  healthy: number;
  synced: number;
  attention: number;
}

export function summarise(applications: PublicApplication[]): ClusterSummary {
  const healthy = applications.filter((a) => a.health === "Healthy").length;
  const synced = applications.filter((a) => a.sync === "Synced").length;
  const attention = applications.filter((a) => a.health !== "Healthy" || a.sync !== "Synced").length;
  return { total: applications.length, healthy, synced, attention };
}
