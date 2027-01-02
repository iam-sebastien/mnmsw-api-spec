/**
 * What the visitor has ticked on the learning paths, kept in this browser's localStorage. There are no sample numbers: a new
 * visitor sees zeros. A box is ticked only by the visitor, and opening a book ticks nothing.
 */
import { PATHS, SKILLS, type LearningPath, type SkillKey } from "./paths";
import { PROGRESS_PATH } from "./routes";

export { PROGRESS_PATH };
export const PROGRESS_KEY = "bashdojo:progress";

export type Tick = SkillKey | "revise";

export interface PathProgress extends Partial<Record<Tick, boolean>> {
  /** When a box was last ticked or cleared, in milliseconds. */
  updated?: number;
}

export type Progress = Record<string, PathProgress>;

type Reads = Pick<Storage, "getItem">;
type Writes = Pick<Storage, "setItem">;

/** The saved progress; anything that is not a record of known paths is ignored rather than trusted. */
export function loadProgress(storage: Reads | null): Progress {
  if (!storage) return {};
  try {
    const value: unknown = JSON.parse(storage.getItem(PROGRESS_KEY) ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    const out: Progress = {};
    for (const path of PATHS) {
      const one = (value as Record<string, unknown>)[path.id];
      if (typeof one !== "object" || one === null) continue;
      const read = one as Record<string, unknown>;
      const kept: PathProgress = {};
      for (const key of [...SKILLS.map((skill) => skill.key), "revise" as const]) if (read[key] === true) kept[key] = true;
      if (typeof read.updated === "number" && Number.isFinite(read.updated)) kept.updated = read.updated;
      out[path.id] = kept;
    }
    return out;
  } catch {
    return {};
  }
}

/** False when the browser would not keep it. */
export function saveProgress(storage: Writes | null, progress: Progress): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function toggle(progress: Progress, id: string, key: Tick, now: number): Progress {
  const current = progress[id] ?? {};
  return { ...progress, [id]: { ...current, [key]: !current[key], updated: now } };
}

/** How many of a path's four skills are ticked. */
export const doneCount = (progress: Progress, id: string) => SKILLS.filter((skill) => progress[id]?.[skill.key]).length;

export function progressStats(progress: Progress) {
  return {
    started: PATHS.filter((path) => doneCount(progress, path.id) > 0).length,
    complete: PATHS.filter((path) => doneCount(progress, path.id) === SKILLS.length).length,
    revise: PATHS.filter((path) => progress[path.id]?.revise).length,
  };
}

export interface NextUp {
  path: LearningPath;
  why: string;
}

/** Up to four paths to look at: those marked for revision, those begun, then the first two not begun. */
export function nextUp(progress: Progress): NextUp[] {
  const revise = PATHS.filter((path) => progress[path.id]?.revise).map((path) => ({ path, why: "Marked for revision" }));
  const begun = PATHS.filter((path) => doneCount(progress, path.id) > 0 && doneCount(progress, path.id) < SKILLS.length && !progress[path.id]?.revise)
    .map((path) => ({ path, why: `${doneCount(progress, path.id)} of ${SKILLS.length} skills ticked` }));
  const fresh = PATHS.filter((path) => doneCount(progress, path.id) === 0 && !progress[path.id]?.revise).slice(0, 2).map((path) => ({ path, why: "Not started" }));
  return [...revise, ...begun, ...fresh].slice(0, 4);
}

export interface Activity {
  at: number;
  text: string;
  href: string;
}

/** The latest six things the visitor did: a box ticked on a path, a study file added. */
export function recentActivity(progress: Progress, files: { name: string; added: number }[]): Activity[] {
  const ticks = Object.entries(progress).flatMap(([id, one]) => {
    const path = PATHS.find((entry) => entry.id === id);
    return path && one.updated ? [{ at: one.updated, text: `Updated progress on ${path.title}`, href: `${PROGRESS_PATH}#paths` }] : [];
  });
  const added = files.filter((file) => file.added).map((file) => ({ at: file.added, text: `Added study file “${file.name}”`, href: "/study#study-files" }));
  return [...ticks, ...added].sort((a, b) => b.at - a.at).slice(0, 6);
}
