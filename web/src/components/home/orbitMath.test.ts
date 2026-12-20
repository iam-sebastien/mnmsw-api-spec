import { describe, expect, it } from "vitest";
import { STEP_SECONDS, advanceMotion, createMotion, easeInOutCubic, mod, nearestPosition, slotTransform, wrapOffset } from "./orbitMath";

describe("orbit maths", () => {
  it("wraps indices and offsets the short way round", () => {
    expect(mod(-1, 6)).toBe(5);
    expect(mod(13, 6)).toBe(1);
    expect(wrapOffset(5, 0, 6)).toBe(-1);
    expect(wrapOffset(1, 0, 6)).toBe(1);
    expect(wrapOffset(2, 13, 6)).toBe(1);
  });

  it("chooses the nearest position that brings a layer to the front", () => {
    expect(nearestPosition(0, 5, 6)).toBe(-1);
    expect(nearestPosition(7, 0, 6)).toBe(6);
    expect(nearestPosition(7, 3, 6)).toBe(9);
    expect(mod(nearestPosition(-8, 2, 6), 6)).toBe(2);
  });

  it("eases from 0 to 1 symmetrically", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.25)).toBeCloseTo(1 - easeInOutCubic(0.75));
  });

  it("puts the selected layer in front, largest and lowest, with its neighbours mirrored", () => {
    const front = slotTransform(0, 6);
    expect(front).toMatchObject({ x: 0, z: 0, focus: 1, depth: 1 });
    expect(front.scale).toBeCloseTo(2.25);

    const right = slotTransform(1, 6);
    const left = slotTransform(-1, 6);
    expect(right.x).toBeCloseTo(-left.x);
    expect(right.scale).toBeCloseTo(left.scale);
    expect(right.scale).toBeLessThan(front.scale);
    expect(right.y).toBeGreaterThan(front.y);
    expect(right.focus).toBe(0);

    const back = slotTransform(3, 6);
    expect(back.depth).toBeCloseTo(0);
    expect(back.scale).toBeCloseTo(0.4);
    expect(back.z).toBeLessThan(right.z);
  });

  it("tweens to a new target over one step and then rests", () => {
    const motion = createMotion(0);
    expect(advanceMotion(motion, 1, 0, 0)).toBe(true);
    expect(motion.current).toBe(0);

    advanceMotion(motion, 1, 0, STEP_SECONDS / 2);
    expect(motion.current).toBeCloseTo(0.5);

    expect(advanceMotion(motion, 1, 0, STEP_SECONDS)).toBe(false);
    expect(motion.current).toBe(1);
  });

  it("takes longer for longer jumps, but never more than twice a step", () => {
    const motion = createMotion(0);
    advanceMotion(motion, 3, 0, 0);
    expect(advanceMotion(motion, 3, 0, STEP_SECONDS * 1.4)).toBe(true);
    expect(advanceMotion(motion, 3, 0, STEP_SECONDS * 1.5 + 1e-6)).toBe(false);

    advanceMotion(motion, 103, 0, 10);
    expect(advanceMotion(motion, 103, 0, 10 + STEP_SECONDS * 1.99)).toBe(true);
    expect(advanceMotion(motion, 103, 0, 10 + STEP_SECONDS * 2 + 1e-6)).toBe(false);
  });

  it("follows a drag directly, then settles from where the drag left it", () => {
    const motion = createMotion(2);
    expect(advanceMotion(motion, 2, 0.4, 5)).toBe(true);
    expect(motion.current).toBeCloseTo(2.4);

    advanceMotion(motion, 3, 0, 6);
    expect(motion.from).toBeCloseTo(2.4);
    advanceMotion(motion, 3, 0, 6 + STEP_SECONDS);
    expect(motion.current).toBe(3);
  });
});
