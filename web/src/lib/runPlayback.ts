/**
 * Plays a recorded run back faster than it happened, for the window on the home page (night/RunReel.tsx). It only places the steps
 * content/run.ts already records on one clock: nothing here adds a step, a time or a figure.
 */
import type { RunStep } from "@/content/run";

/** How long the playback takes, whatever the run took. */
export const PLAYBACK_MS = 12_000;

export interface Playback {
  /** When the first step happened, in milliseconds since 1970 (UTC). */
  start: number;
  /** Milliseconds of real time from the first step to the last. */
  total: number;
  /** Each step's id, and how long after the first step it was reached, in real milliseconds. */
  steps: { id: string; offset: number }[];
}

/**
 * Places the steps on the run's own clock. A step that gives no time of its own (CI build #24 is only "by 23:32") is
 * reached when the next step that does give one starts, because the build had to be done before the pull request that
 * carries its image. The order of the steps is kept even if two times were ever listed the wrong way round.
 */
export function buildPlayback(steps: readonly RunStep[]): Playback {
  const times = steps.map((step) => (step.at ? Date.parse(step.at) : Number.NaN));
  if (times.every(Number.isNaN)) throw new Error("A playback needs at least one step with a time.");

  // A step without a time takes the next one's; one after the last timed step takes the last.
  let next = Number.NaN;
  for (let index = times.length - 1; index >= 0; index -= 1) {
    if (Number.isNaN(times[index])) times[index] = next;
    else next = times[index];
  }
  let previous = times.find((time) => !Number.isNaN(time)) as number;
  for (let index = 0; index < times.length; index += 1) {
    if (Number.isNaN(times[index])) times[index] = previous;
    previous = times[index] = Math.max(times[index], previous);
  }

  const start = times[0];
  return { start, total: times[times.length - 1] - start, steps: steps.map((step, index) => ({ id: step.id, offset: times[index] - start })) };
}

const clamp = (progress: number) => Math.min(1, Math.max(0, progress));

/** How many steps have happened by this point (0 to 1) in the playback. The first step has happened at 0. */
export function shownAt(playback: Playback, progress: number): number {
  const elapsed = clamp(progress) * playback.total;
  return playback.steps.filter((step) => step.offset <= elapsed).length;
}

const two = (value: number) => String(value).padStart(2, "0");

/** The run's own wall clock, in UTC as the page's times are, at this point in the playback. */
export function clockAt(playback: Playback, progress: number): string {
  const moment = new Date(playback.start + clamp(progress) * playback.total);
  return `${two(moment.getUTCHours())}:${two(moment.getUTCMinutes())}`;
}

const unit = (value: number, name: string) => `${value} ${name}${value === 1 ? "" : "s"}`;

/** "1 hour 46 minutes": the length of the run in the words the page already uses. */
export function durationLabel(milliseconds: number): string {
  const minutes = Math.round(milliseconds / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 ? unit(hours, "hour") : "", hours === 0 || rest > 0 ? unit(rest, "minute") : ""].filter(Boolean).join(" ");
}
