import { describe, expect, it } from "vitest";
import { ARRIVED, FOLLOW, HOVER_SPIN, STEER, advance, along, release, shortest, target, type Turn } from "./turn";

const rest = (over: Partial<Turn> = {}): Turn => ({ base: 0, angle: 0, spin: 0, x: 0, hover: false, ...over });

describe("where the pointer is along a row", () => {
  it("is -1 at the left edge, 0 in the middle and 1 at the right", () => {
    expect(along(100, 100, 400)).toBe(-1);
    expect(along(300, 100, 400)).toBe(0);
    expect(along(500, 100, 400)).toBe(1);
  });

  it("stays within -1 and 1 when the pointer is past either edge, and is 0 for a row with no width", () => {
    expect(along(-50, 100, 400)).toBe(-1);
    expect(along(900, 100, 400)).toBe(1);
    expect(along(5, 0, 0)).toBe(0);
  });
});

describe("the short way round", () => {
  it("never asks for more than half a turn", () => {
    expect(shortest(7)).toBeCloseTo(7 - 2 * Math.PI);
    expect(shortest(-7)).toBeCloseTo(2 * Math.PI - 7);
    expect(shortest(0.3)).toBeCloseTo(0.3);
    for (let turns = -5; turns <= 5; turns += 1) expect(Math.abs(shortest(0.5 + turns * 2 * Math.PI))).toBeCloseTo(0.5);
  });
});

describe("the target", () => {
  it("is the resting angle until the pointer arrives", () => {
    expect(target(rest({ base: -0.4, spin: 2, x: 1 }), false)).toBe(-0.4);
  });

  it("adds the slow turn and the lean while hovered, and neither with reduced motion", () => {
    const hovered = rest({ base: -0.4, spin: 1, x: 0.5, hover: true });
    expect(target(hovered, false)).toBeCloseTo(-0.4 + 1 + 0.5 * STEER);
    expect(target(hovered, true)).toBe(-0.4);
  });
});

describe("a frame", () => {
  it("turns by itself while hovered, at the set rate", () => {
    const { turn, moving } = advance(rest({ hover: true }), 0.1, false);
    expect(turn.spin).toBeCloseTo(0.1 * HOVER_SPIN);
    expect(moving).toBe(true);
  });

  it("follows its target by the same share of the way whatever the frame rate", () => {
    const once = advance(rest({ base: 1 }), 0.1, false).turn.angle;
    expect(once).toBeCloseTo(1 - Math.exp(-FOLLOW * 0.1));
    let split = rest({ base: 1 });
    for (let step = 0; step < 10; step += 1) split = advance(split, 0.01, false).turn;
    expect(split.angle).toBeCloseTo(once, 3);
  });

  it("stops asking for frames once it has arrived", () => {
    let turn = rest({ base: 0.5 });
    let moving = true;
    for (let frame = 0; frame < 400 && moving; frame += 1) ({ turn, moving } = advance(turn, 1 / 60, false));
    expect(moving).toBe(false);
    expect(Math.abs(turn.angle - 0.5)).toBeLessThanOrEqual(ARRIVED + 1e-9);
  });

  it("goes home the short way after several turns, rather than rewinding them", () => {
    const held = rest({ angle: 7, spin: 7, hover: true });
    const { turn } = advance(release(held), 1 / 60, false);
    // 7 rad is a little more than one turn: home is 0.717 rad back (at 2 pi), not 7. One frame covers its share of that short way.
    expect(turn.angle).toBeCloseTo(7 - (7 - 2 * Math.PI) * (1 - Math.exp(-FOLLOW / 60)), 5);
    let current = release(held);
    let moving = true;
    for (let frame = 0; frame < 600 && moving; frame += 1) ({ turn: current, moving } = advance(current, 1 / 60, false));
    expect(Math.abs(shortest(current.angle - 0))).toBeLessThan(0.01);
  });

  it("with reduced motion is simply at its resting angle, with nothing left to draw after it", () => {
    const { turn, moving } = advance(rest({ base: -0.45, angle: 3, hover: true, spin: 1, x: 1 }), 0.016, true);
    expect(moving).toBe(false);
    // The same angle as the resting one, give or take whole turns.
    expect(shortest(turn.angle - -0.45)).toBeCloseTo(0, 5);
  });

  it("releasing clears the slow turn and the lean but keeps the angle it is drawn at", () => {
    const held = rest({ angle: 1.2, spin: 3, x: 0.8, hover: true, base: -0.4 });
    expect(release(held)).toEqual({ base: -0.4, angle: 1.2, spin: 0, x: 0, hover: false });
  });
});
