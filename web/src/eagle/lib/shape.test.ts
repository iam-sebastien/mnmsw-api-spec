import { describe, expect, it } from "vitest";
import { round, springEasing, step, toMask } from "./shape";

describe("stepped-card geometry", () => {
  it("rounds to two decimals", () => {
    expect(round(1.234)).toBe(1.23);
    expect(round(-0.006)).toBe(-0.01);
  });

  it("draws the tab step up, left to right, as two arcs that share a tangent", () => {
    expect(step(100, 36, 0)).toBe("H82A18 18 0 0 0 100 18A18 18 0 0 1 118 0");
  });

  it("mirrors both sweeps when traced right to left", () => {
    expect(step(100, 0, 20, { rtl: true })).toBe("H110A10 10 0 0 0 100 10A10 10 0 0 1 90 20");
  });

  it("runs straight on when there is no step", () => {
    expect(step(100, 5, 5)).toBe("H100");
  });

  it("wraps a path in a data-URI mask that fills with the path", () => {
    const mask = toMask("M0 0H10V10Z", 300, 405.41);
    expect(mask.startsWith('url("data:image/svg+xml,')).toBe(true);
    const svg = decodeURIComponent(mask.slice('url("data:image/svg+xml,'.length, -2));
    expect(svg).toContain('viewBox="0 0 300 405.41"');
    expect(svg).toContain('preserveAspectRatio="none"');
    expect(svg).toContain('<path d="M0 0H10V10Z" fill="#000"/>');
  });

  it("samples the spring into a linear() easing that starts at 0 and lands on 1", () => {
    for (const bounce of [0, 0.45, 1]) {
      const values = springEasing(bounce).slice("linear(".length, -1).split(", ").map(Number);
      expect(values).toHaveLength(41);
      expect(values[0]).toBe(0);
      expect(values.at(-1)).toBe(1);
    }
  });

  it("overshoots 1 when it bounces and never does when critically damped", () => {
    const peak = (bounce: number) => Math.max(...springEasing(bounce).slice(7, -1).split(", ").map(Number));
    expect(peak(0.45)).toBeGreaterThan(1);
    expect(peak(0)).toBeLessThanOrEqual(1);
  });
});
