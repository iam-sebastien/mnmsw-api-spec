import { describe, expect, it } from "vitest";
import { captionWeights, clamp01, fitDistance, frontAt, sheetShow, smooth, stageProgress, sweepAt, turnAt } from "./morphMath";

const steps = Array.from({ length: 101 }, (_, i) => i / 100);

describe("the stage", () => {
  it("is 0 when its top meets the top of the window, 1 when its bottom meets the bottom, and holds outside", () => {
    expect(stageProgress(0, 2000, 800)).toBe(0);
    expect(stageProgress(-600, 2000, 800)).toBeCloseTo(0.5);
    expect(stageProgress(-1200, 2000, 800)).toBe(1);
    expect(stageProgress(300, 2000, 800)).toBe(0);
    expect(stageProgress(-5000, 2000, 800)).toBe(1);
  });

  it("is 0 for a stage no taller than the window, which has nothing to scroll through", () => {
    expect(stageProgress(-50, 700, 800)).toBe(0);
    expect(stageProgress(-50, 800, 800)).toBe(0);
  });
});

describe("the sweep", () => {
  it("holds still at both ends, so the first and last tenth of the scroll are settled pictures", () => {
    for (const p of steps.filter((value) => value <= 0.1)) expect(sweepAt(p)).toBe(0);
    for (const p of steps.filter((value) => value >= 0.9)) expect(sweepAt(p)).toBe(1);
    expect(sweepAt(0.12)).toBeGreaterThan(0);
    expect(sweepAt(0.88)).toBeLessThan(1);
  });

  it("never goes backwards as the page scrolls on, and is halfway at the middle", () => {
    let last = 0;
    for (const p of steps) {
      expect(sweepAt(p)).toBeGreaterThanOrEqual(last);
      last = sweepAt(p);
    }
    expect(sweepAt(0.5)).toBeCloseTo(0.5);
  });

  it("puts the front clear of the cloud at both ends: all solid at 0, all wire at 1", () => {
    const span = { min: -4, max: 5 };
    expect(frontAt(0, span)).toBeLessThan(span.min);
    expect(frontAt(1, span)).toBeGreaterThan(span.max);
    expect(frontAt(0.5, span)).toBeCloseTo((span.min + span.max) / 2);
    let last = -Infinity;
    for (const p of steps) {
      expect(frontAt(p, span)).toBeGreaterThanOrEqual(last);
      last = frontAt(p, span);
    }
  });

  it("turns the cloud further as it goes, and never backwards", () => {
    expect(turnAt(1)).toBeGreaterThan(turnAt(0));
    let last = -Infinity;
    for (const p of steps) {
      expect(turnAt(p)).toBeGreaterThanOrEqual(last);
      last = turnAt(p);
    }
  });

  it("shows the scanning sheet only while the front is inside the cloud", () => {
    expect(sheetShow(0)).toBe(0);
    expect(sheetShow(1)).toBe(0);
    expect(sheetShow(0.5)).toBe(1);
    for (const p of steps) {
      expect(sheetShow(p)).toBeGreaterThanOrEqual(0);
      expect(sheetShow(p)).toBeLessThanOrEqual(1);
    }
  });
});

describe("the captions", () => {
  it("say what is solid at the start and what is wire at the end", () => {
    expect(captionWeights(0)).toEqual({ live: 1, structure: 0 });
    expect(captionWeights(1)).toEqual({ live: 0, structure: 1 });
  });

  it("are never both on show: one is gone before the other arrives", () => {
    for (const p of steps) {
      const { live, structure } = captionWeights(p);
      expect(Math.min(live, structure)).toBe(0);
    }
  });

  it("swap where the front is in the middle of the cloud", () => {
    const { live, structure } = captionWeights(0.5);
    expect(live).toBe(0);
    expect(structure).toBe(0);
    expect(captionWeights(0.4).live).toBeGreaterThan(0.5);
    expect(captionWeights(0.6).structure).toBeGreaterThan(0.5);
  });
});

describe("helpers", () => {
  it("clamps and smooths", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(3)).toBe(1);
    expect(smooth(0, 1, 0.5)).toBe(0.5);
    expect(smooth(0, 1, 2)).toBe(1);
  });
});

describe("the camera", () => {
  const ball = (x: number, radius: number) => ({ centre: [x, 0, 0] as const, radius });

  it("stands further back for a wider cloud, a bigger ring, or a narrower picture", () => {
    expect(fitDistance([ball(4, 1)], 2, 0, 0)).toBeGreaterThan(fitDistance([ball(2, 1)], 2, 0, 0));
    expect(fitDistance([ball(3, 2)], 2, 0, 0)).toBeGreaterThan(fitDistance([ball(3, 1)], 2, 0, 0));
    expect(fitDistance([ball(5, 1)], 0.75, 0, 0)).toBeGreaterThan(fitDistance([ball(5, 1)], 2.2, 0, 0));
  });

  it("holds a ball's whole width in a wide picture: its far edge falls inside the frustum", () => {
    const aspect = 1.6;
    const distance = fitDistance([ball(5, 1.2)], aspect, 0, 0);
    const halfFov = Math.tan((38 / 2) * (Math.PI / 180));
    const nearest = distance - 1.2;
    expect((5 + 1.2) / (nearest * halfFov * aspect)).toBeLessThanOrEqual(1.0001);
  });

  it("allows for a ball swinging towards the camera as the cloud turns: nearer is larger, so it needs more room than the same ball swung away", () => {
    const swungTowards = fitDistance([ball(5, 1)], 2, -Math.PI / 2, 0);
    const swungAway = fitDistance([ball(5, 1)], 2, Math.PI / 2, 0);
    expect(swungTowards).toBeGreaterThan(swungAway);
    expect(swungTowards).toBeGreaterThan(fitDistance([ball(0, 1)], 2, -Math.PI / 2, 0));
  });

  it("is never closer than the floor, so an empty or tiny cloud does not put the camera inside it", () => {
    expect(fitDistance([], 2, 0, 0)).toBeGreaterThanOrEqual(4);
  });
});
