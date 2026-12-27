import { describe, expect, it } from "vitest";
import { RUN_STEPS, RUN_TIMING, type RunStep } from "@/content/run";
import { PLAYBACK_MS, buildPlayback, clockAt, durationLabel, shownAt } from "./runPlayback";

const step = (id: string, at?: string): RunStep => ({ id, at, time: "", title: id, body: "", evidence: [] });

describe("buildPlayback", () => {
  const playback = buildPlayback(RUN_STEPS);

  it("puts every published step on one clock, in order, from the first to the last", () => {
    expect(playback.steps.map((item) => item.id)).toEqual(RUN_STEPS.map((item) => item.id));
    expect(playback.steps[0].offset).toBe(0);
    const offsets = playback.steps.map((item) => item.offset);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(playback.total).toBe(Date.parse("2026-12-20T00:52:23Z") - Date.parse("2026-12-19T23:06:26Z"));
    expect(playback.steps.at(-1)?.offset).toBe(playback.total);
  });

  it("uses the times the page gives, to the second", () => {
    const merged = Date.parse(RUN_STEPS[0].at as string);
    for (const [index, published] of RUN_STEPS.entries()) {
      if (published.at) expect(playback.steps[index].offset, published.id).toBe(Date.parse(published.at) - merged);
    }
  });

  it("reaches a step that gives no time when the next one starts, never before", () => {
    const build = playback.steps.find((item) => item.id === "build");
    const devPullRequest = playback.steps.find((item) => item.id === "dev-pull-request");
    expect(RUN_STEPS.find((item) => item.id === "build")?.at).toBeUndefined();
    expect(build?.offset).toBe(devPullRequest?.offset);
  });

  it("says the run took what the page already says it took", () => {
    const published = RUN_TIMING.find((item) => item.span === "Merge to a scanned staging");
    expect(published).toBeDefined();
    expect(durationLabel(playback.total)).toBe(published?.took);
  });

  it("fills gaps from the next time, then the last one, and keeps a step from going back in time", () => {
    const filled = buildPlayback([
      step("a", "2026-01-01T10:00:00Z"), step("b"), step("c", "2026-01-01T10:10:00Z"),
      step("d", "2026-01-01T10:05:00Z"), step("e"),
    ]);
    expect(filled.steps.map((item) => item.offset / 60_000)).toEqual([0, 10, 10, 10, 10]);
    expect(filled.total).toBe(10 * 60_000);
  });

  it("refuses to invent a clock when no step has a time", () => {
    expect(() => buildPlayback([step("a"), step("b")])).toThrow(/at least one step with a time/);
  });
});

describe("shownAt and clockAt", () => {
  const playback = buildPlayback(RUN_STEPS);

  it("shows the first step at the start and every step at the end, whatever is passed in", () => {
    expect(shownAt(playback, 0)).toBe(1);
    expect(shownAt(playback, 1)).toBe(RUN_STEPS.length);
    expect(shownAt(playback, -3)).toBe(1);
    expect(shownAt(playback, 7)).toBe(RUN_STEPS.length);
  });

  it("adds a step exactly when the clock reaches it, and the count never goes down", () => {
    let last = 0;
    for (let index = 0; index <= 2000; index += 1) {
      const count = shownAt(playback, index / 2000);
      expect(count).toBeGreaterThanOrEqual(last);
      last = count;
    }
    for (const item of playback.steps.filter((entry) => entry.offset > 0)) {
      const before = shownAt(playback, (item.offset - 1) / playback.total);
      const at = shownAt(playback, item.offset / playback.total);
      expect(at, item.id).toBeGreaterThan(before);
      expect(playback.steps[at - 1].offset, item.id).toBeLessThanOrEqual(item.offset);
    }
  });

  it("reads the run's own UTC clock", () => {
    expect(clockAt(playback, 0)).toBe("23:06");
    expect(clockAt(playback, 1)).toBe("00:52");
    expect(clockAt(playback, (26 * 60_000) / playback.total)).toBe("23:32");
    expect(clockAt(playback, -1)).toBe("23:06");
    expect(clockAt(playback, 9)).toBe("00:52");
  });

  it("plays a run of hours in seconds", () => {
    expect(PLAYBACK_MS).toBeGreaterThanOrEqual(6_000);
    expect(PLAYBACK_MS).toBeLessThanOrEqual(20_000);
    expect(playback.total / PLAYBACK_MS).toBeGreaterThan(100);
  });
});

describe("durationLabel", () => {
  it("writes hours and minutes the way the page does, with the right plurals", () => {
    expect(durationLabel(6_357_000)).toBe("1 hour 46 minutes");
    expect(durationLabel(3_600_000)).toBe("1 hour");
    expect(durationLabel(7_260_000)).toBe("2 hours 1 minute");
    expect(durationLabel(120_000)).toBe("2 minutes");
    expect(durationLabel(60_000)).toBe("1 minute");
    expect(durationLabel(0)).toBe("0 minutes");
  });
});
