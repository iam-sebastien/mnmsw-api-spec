import { describe, expect, it } from "vitest";
import { LOOP_SECONDS, STEP_DEGREES, TILT, crossings, graticule, spinAt, turn } from "./globeMath";

describe("the angle over time", () => {
  it("turns briskly enough to be seen moving at a glance, and slowly enough to read as a planet: a turn takes 20 to 60 seconds", () => {
    expect(LOOP_SECONDS).toBeGreaterThanOrEqual(20);
    expect(LOOP_SECONDS).toBeLessThanOrEqual(60);
  });

  it("is the same picture one loop later: the loop has no seam", () => {
    for (const seconds of [0, 1.7, 33, 119.999, 4000.25]) {
      const now = spinAt(seconds);
      const later = spinAt(seconds + LOOP_SECONDS);
      expect(Math.abs(Math.sin(now) - Math.sin(later))).toBeLessThan(1e-9);
      expect(Math.abs(Math.cos(now) - Math.cos(later))).toBeLessThan(1e-9);
    }
  });

  it("turns one way, steadily, and is a whole turn in one loop", () => {
    const step = LOOP_SECONDS / 240;
    let previous = spinAt(0);
    for (let index = 1; index < 240; index += 1) {
      const current = spinAt(index * step);
      expect(current - previous).toBeCloseTo((Math.PI * 2) / 240, 9);
      previous = current;
    }
    expect(spinAt(LOOP_SECONDS / 2)).toBeCloseTo(Math.PI, 9);
  });

  it("stays inside one turn, even for a negative or huge time", () => {
    for (const seconds of [-5, -LOOP_SECONDS, 1e7]) {
      const spin = spinAt(seconds);
      expect(spin).toBeGreaterThanOrEqual(0);
      expect(spin).toBeLessThan(Math.PI * 2);
    }
  });
});

describe("the lines", () => {
  const lines = graticule();

  it("has one equator, four more parallels and twelve meridians", () => {
    expect(lines.filter((line) => line.kind === "equator")).toHaveLength(1);
    expect(lines.filter((line) => line.kind === "parallel")).toHaveLength(4);
    expect(lines.filter((line) => line.kind === "meridian")).toHaveLength(360 / STEP_DEGREES);
  });

  it("keeps every point on a sphere of radius one", () => {
    for (const line of lines) for (const point of line.points) expect(Math.hypot(point.x, point.y, point.z)).toBeCloseTo(1, 9);
  });

  it("runs each meridian pole to pole and closes each parallel", () => {
    for (const line of lines) {
      const first = line.points[0];
      const last = line.points[line.points.length - 1];
      if (line.kind === "meridian") {
        expect(first.y).toBeCloseTo(-1, 9);
        expect(last.y).toBeCloseTo(1, 9);
      } else {
        expect(Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z)).toBeLessThan(1e-9);
      }
    }
  });

  it("is built once", () => {
    expect(graticule()).toBe(lines);
  });

  it("marks where a parallel meets a meridian", () => {
    expect(crossings()).toHaveLength(5 * (360 / STEP_DEGREES));
  });
});

describe("turning a point", () => {
  it("keeps it on the sphere", () => {
    const turned = turn({ x: 0.6, y: 0.64, z: 0.48 }, 1.3, TILT);
    expect(Math.hypot(turned.x, turned.y, turned.z)).toBeCloseTo(1, 9);
  });

  it("brings the point facing the viewer to the centre when nothing is turned or tilted", () => {
    const turned = turn({ x: 0, y: 0, z: 1 }, 0, 0);
    expect(turned).toEqual({ x: 0, y: 0, z: 1 });
  });

  it("carries a point a quarter turn round to the side, and out of sight at the half turn", () => {
    expect(turn({ x: 0, y: 0, z: 1 }, Math.PI / 2, 0).x).toBeCloseTo(1, 9);
    expect(turn({ x: 0, y: 0, z: 1 }, Math.PI, 0).z).toBeCloseTo(-1, 9);
  });

  it("leans the north pole toward the viewer by the tilt", () => {
    const pole = turn({ x: 0, y: 1, z: 0 }, 0, TILT);
    expect(pole.z).toBeCloseTo(Math.sin(TILT), 9);
    expect(pole.y).toBeCloseTo(Math.cos(TILT), 9);
  });
});
