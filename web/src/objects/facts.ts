import { DRILL_PATH } from "@/content/drill";
import { tiles } from "@/night/content";

/**
 * What each small object shows, read from the same words the row beside it prints. An object is drawn only when the numbers it
 * needs can be read from those words: a picture that cannot be tied to its figure is left out, not guessed at.
 */
export type ObjectFacts =
  | { kind: "wheel"; controlPlanes: number; workers: number }
  | { kind: "stopwatch"; hours: number; minutes: number }
  | { kind: "gate"; refused: number; total: number }
  | { kind: "towers"; signals: number }
  | { kind: "cluster" }
  | { kind: "drums" };

export type ObjectKind = ObjectFacts["kind"];

const number = (match: RegExpMatchArray | null, at: number): number | null => (match?.[at] === undefined ? null : Number(match[at]));

/** The facts for the row that links to `href`, or null where there is no object for it or its words do not carry the numbers. */
export function factsFor(href: string): ObjectFacts | null {
  const tile = tiles().find((candidate) => candidate.href === href);
  if (!tile) return null;

  if (href === "/kubernetes") {
    const match = /^(\d+) control planes?, (\d+) workers?$/.exec(tile.caption);
    const controlPlanes = number(match, 1);
    const workers = number(match, 2);
    return controlPlanes === null || workers === null ? null : { kind: "wheel", controlPlanes, workers };
  }
  if (href === "/ci-cd") {
    const minutes = number(/(\d+) minutes?/.exec(tile.figure), 1) ?? 0;
    const hours = number(/(\d+) hours?/.exec(tile.figure), 1) ?? 0;
    return hours === 0 && minutes === 0 ? null : { kind: "stopwatch", hours, minutes };
  }
  if (href === "/devsecops") {
    const match = /^(\d+) of (\d+) refused$/.exec(tile.figure);
    const refused = number(match, 1);
    const total = number(match, 2);
    return refused === null || total === null || total < 1 || refused > total ? null : { kind: "gate", refused, total };
  }
  if (href === "/observability") {
    const signals = number(/^(\d+) signals?$/.exec(tile.figure), 1);
    return signals === null || signals < 1 ? null : { kind: "towers", signals };
  }
  if (href === "/live") return { kind: "cluster" };
  if (href === DRILL_PATH) return { kind: "drums" };
  return null;
}
