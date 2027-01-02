import { describe, expect, it } from "vitest";
import { PATHS } from "./paths";
import { PROGRESS_KEY, doneCount, loadProgress, nextUp, progressStats, recentActivity, saveProgress, toggle } from "./progress";

const stored = (value: unknown) => ({ getItem: (key: string) => (key === PROGRESS_KEY ? (typeof value === "string" ? value : JSON.stringify(value)) : null) });

describe("progress", () => {
  it("starts at zero for a new visitor, and reads nothing where there is no storage", () => {
    expect(loadProgress(null)).toEqual({});
    expect(loadProgress({ getItem: () => null })).toEqual({});
    expect(progressStats({})).toEqual({ started: 0, complete: 0, revise: 0 });
    expect(nextUp({}).map((one) => one.path.id)).toEqual(["linux", "networking"]);
  });

  it("keeps only known paths and real ticks, and survives damaged data", () => {
    const read = loadProgress(stored({ linux: { understand: true, explain: "yes", extra: true, updated: 5 }, nothing: { understand: true }, git: 3 }));
    expect(read).toEqual({ linux: { understand: true, updated: 5 } });
    for (const bad of ["not json", "[1,2]", "null", "7"]) expect(loadProgress(stored(bad)), bad).toEqual({});
    expect(loadProgress({ getItem: () => { throw new Error("denied"); } })).toEqual({});
  });

  it("ticks and clears one box at a time and stamps when", () => {
    const one = toggle({}, "linux", "understand", 100);
    expect(one).toEqual({ linux: { understand: true, updated: 100 } });
    const two = toggle(one, "linux", "revise", 200);
    expect(doneCount(two, "linux")).toBe(1);
    expect(two.linux).toEqual({ understand: true, revise: true, updated: 200 });
    expect(toggle(two, "linux", "understand", 300).linux).toEqual({ understand: false, revise: true, updated: 300 });
  });

  it("counts paths begun, complete and marked for revision", () => {
    let progress = {};
    for (const key of ["understand", "explain", "implement", "troubleshoot"] as const) progress = toggle(progress, "docker", key, 1);
    progress = toggle(progress, "git", "understand", 2);
    progress = toggle(progress, "aws", "revise", 3);
    expect(progressStats(progress)).toEqual({ started: 2, complete: 1, revise: 1 });
  });

  it("puts revision first, then paths begun, then two not begun, at most four", () => {
    let progress = toggle({}, "aws", "revise", 1);
    progress = toggle(progress, "git", "understand", 2);
    const next = nextUp(progress);
    expect(next.map((one) => [one.path.id, one.why])).toEqual([
      ["aws", "Marked for revision"], ["git", "1 of 4 skills ticked"], ["linux", "Not started"], ["networking", "Not started"],
    ]);
    expect(nextUp(Object.fromEntries(PATHS.map((path) => [path.id, { revise: true }])))).toHaveLength(4);
  });

  it("lists the latest six things done, newest first, from ticks and from files added", () => {
    const progress = toggle(toggle({}, "linux", "understand", 10), "git", "explain", 30);
    const files = [{ name: "notes", added: 20 }, { name: "old", added: 0 }];
    const activity = recentActivity(progress, files);
    expect(activity.map((one) => one.at)).toEqual([30, 20, 10]);
    expect(activity[1]!.text).toBe("Added study file “notes”");
    const many = recentActivity({}, Array.from({ length: 9 }, (_, i) => ({ name: `f${i}`, added: i + 1 })));
    expect(many).toHaveLength(6);
    expect(many[0]!.at).toBe(9);
  });

  it("saves, and says so when the browser will not keep it", () => {
    const written: string[] = [];
    expect(saveProgress({ setItem: (_key, value) => void written.push(value) }, { linux: { understand: true } })).toBe(true);
    expect(JSON.parse(written[0]!)).toEqual({ linux: { understand: true } });
    expect(saveProgress(null, {})).toBe(false);
    expect(saveProgress({ setItem: () => { throw new Error("full"); } }, {})).toBe(false);
  });
});
