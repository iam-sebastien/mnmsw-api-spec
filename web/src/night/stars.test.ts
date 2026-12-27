import { describe, expect, it } from "vitest";
import { STAR_SEED, makeStars, starCount, twinkle } from "./stars";

describe("starCount", () => {
  it("grows with the area, and stays between a sparse sky and a crowd", () => {
    expect(starCount(1440, 900)).toBe(144);
    expect(starCount(1440, 900)).toBeGreaterThan(starCount(800, 600));
    expect(starCount(375, 812)).toBe(40);
    expect(starCount(10, 10)).toBe(40);
    expect(starCount(0, 0)).toBe(40);
    expect(starCount(7680, 4320)).toBe(260);
  });
});

describe("makeStars", () => {
  it("draws the same sky for the same seed, and a different one for another", () => {
    expect(makeStars(80)).toEqual(makeStars(80));
    expect(makeStars(80)).toEqual(makeStars(80, STAR_SEED));
    expect(makeStars(80, 7)).not.toEqual(makeStars(80));
  });

  it("only adds stars when asked for more: the ones already there do not move", () => {
    const few = makeStars(60);
    const many = makeStars(200);
    expect(many).toHaveLength(200);
    expect(many.slice(0, 60)).toEqual(few);
  });

  it("keeps every star inside the sky, small, and never fully bright or invisible", () => {
    for (const star of makeStars(260)) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(1);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThan(1);
      expect(star.r).toBeGreaterThanOrEqual(0.45);
      expect(star.r).toBeLessThanOrEqual(1.56);
      expect(star.alpha).toBeGreaterThanOrEqual(0.25);
      expect(star.alpha).toBeLessThanOrEqual(0.85);
      expect(star.speed).toBeGreaterThan(0.29);
      expect(star.speed).toBeLessThan(1.41);
    }
  });

  it("spreads the stars over the whole sky and tints only a few of them", () => {
    const stars = makeStars(260);
    const quarter = (test: (star: { x: number; y: number }) => boolean) => stars.filter(test).length;
    for (const count of [
      quarter((s) => s.x < 0.5 && s.y < 0.5), quarter((s) => s.x >= 0.5 && s.y < 0.5),
      quarter((s) => s.x < 0.5 && s.y >= 0.5), quarter((s) => s.x >= 0.5 && s.y >= 0.5),
    ]) expect(count).toBeGreaterThan(40);
    const warm = stars.filter((star) => star.warm).length;
    expect(warm).toBeGreaterThan(5);
    expect(warm).toBeLessThan(60);
  });
});

describe("twinkle", () => {
  const star = makeStars(1)[0];

  it("never brighter than the star rests at, and never below 40% of it", () => {
    for (let second = 0; second < 60; second += 0.25) {
      const alpha = twinkle(star, second);
      expect(alpha).toBeLessThanOrEqual(star.alpha + 1e-9);
      expect(alpha).toBeGreaterThanOrEqual(star.alpha * 0.4);
    }
  });

  it("actually changes over time, and repeats", () => {
    const seen = new Set(Array.from({ length: 40 }, (_, index) => twinkle(star, index * 0.2).toFixed(4)));
    expect(seen.size).toBeGreaterThan(10);
    expect(twinkle(star, 5)).toBeCloseTo(twinkle(star, 5 + (Math.PI * 2) / star.speed), 9);
  });
});
