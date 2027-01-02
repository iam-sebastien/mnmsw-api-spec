import { describe, expect, it } from "vitest";
import { EYE, HEAD, IRIS, PIVOT, REACH, REST, SOFT, approach, arrived, gazeToward, poseFor } from "./gaze";

describe("where the eagle looks", () => {
  const eye = { x: 500, y: 300 };

  it("looks straight ahead at a pointer on its eye", () => {
    expect(gazeToward(eye, eye, 600)).toEqual({ x: 0, y: 0 });
  });

  it("looks toward the pointer, on each axis", () => {
    expect(gazeToward({ x: 900, y: 300 }, eye, 600).x).toBeGreaterThan(0);
    expect(gazeToward({ x: 100, y: 300 }, eye, 600).x).toBeLessThan(0);
    expect(gazeToward({ x: 500, y: 50 }, eye, 600).y).toBeLessThan(0);
    expect(gazeToward({ x: 500, y: 800 }, eye, 600).y).toBeGreaterThan(0);
  });

  it("looks as far one way as the other", () => {
    const right = gazeToward({ x: 800, y: 300 }, eye, 600);
    const left = gazeToward({ x: 200, y: 300 }, eye, 600);
    expect(right.x).toBeCloseTo(-left.x, 10);
  });

  it("turns further the further away the pointer is, and never past a full gaze", () => {
    const at = (distance: number) => gazeToward({ x: eye.x + distance, y: eye.y }, eye, 600).x;
    expect(at(50)).toBeLessThan(at(200));
    expect(at(200)).toBeLessThan(at(800));
    expect(at(1e7)).toBeLessThanOrEqual(1);
    expect(gazeToward({ x: -1e7, y: 1e7 }, eye, 600)).toEqual({ x: -1, y: 1 });
  });

  it("copes with a window that reports no size", () => {
    const gaze = gazeToward({ x: 900, y: 600 }, eye, 0);
    expect(Number.isFinite(gaze.x) && Number.isFinite(gaze.y)).toBe(true);
  });
});

describe("how the head and the pupil move", () => {
  it("leaves the photograph exactly as it is at a straight gaze", () => {
    expect(poseFor({ x: 0, y: 0 }, { x: 0, y: 0 })).toEqual(REST);
  });

  it("turns the head and the eyes toward a pointer to the lower right", () => {
    const pose = poseFor({ x: 1, y: 1 }, { x: 1, y: 1 });
    expect(pose).toEqual({ headX: REACH.headX, headY: REACH.headY, roll: REACH.roll, eyeX: REACH.eyeX, eyeY: REACH.eyeY });
  });

  it("turns them the other way for a pointer to the upper left, and lifts the beak", () => {
    const pose = poseFor({ x: -1, y: -1 }, { x: -1, y: -1 });
    expect(pose.headX).toBeLessThan(0);
    expect(pose.headY).toBeLessThan(0);
    expect(pose.eyeX).toBeLessThan(0);
    expect(pose.eyeY).toBeLessThan(0);
    // A negative roll is anticlockwise on screen: the beak, to the right of the neck, goes up.
    expect(pose.roll).toBeLessThan(0);
  });

  it("lets the eyes and the head look in different directions at the same moment", () => {
    const pose = poseFor({ x: 0, y: 0 }, { x: 1, y: 0 });
    expect(pose.eyeX).toBe(REACH.eyeX);
    expect(pose.headX).toBe(0);
    expect(pose.roll).toBe(0);
  });

  it("keeps the pupil well inside the iris, however far the eyes turn", () => {
    const pupil = 16;
    const iris = 40;
    expect(Math.hypot(REACH.eyeX, REACH.eyeY) + pupil).toBeLessThan(iris);
    expect(IRIS.inner).toBeLessThan(IRIS.outer);
  });
});

describe("the part of the photograph that moves as one piece", () => {
  const inside = (point: { x: number; y: number }) => ((point.x - HEAD.x) / HEAD.rx) ** 2 + ((point.y - HEAD.y) / HEAD.ry) ** 2;

  it("holds the whole head: the beak tip, the crest, the brow and the eye, as measured on the photograph", () => {
    const landmarks = {
      "beak tip": { x: 1310, y: 870 },
      "top of the crest": { x: 1100, y: 404 },
      "left of the crest": { x: 700, y: 660 },
      "right of the brow": { x: 1384, y: 560 },
      eye: EYE,
    };
    for (const [name, point] of Object.entries(landmarks)) expect(inside(point), name).toBeLessThanOrEqual(1);
  });

  it("fades out across the neck, below the head, around the point the head turns about", () => {
    expect(SOFT).toBeGreaterThan(1);
    expect(PIVOT.y).toBeGreaterThan(HEAD.y);
    // The turn is taken up before the shoulder: the top of the wing lies past the soft edge and does not move.
    expect(inside({ x: 1540, y: 1120 })).toBeGreaterThan(SOFT ** 2);
  });
});

describe("how the head settles", () => {
  it("closes on its target without passing it", () => {
    let value = 0;
    for (let frame = 0; frame < 200; frame += 1) {
      value = approach(value, 1, 5, 1 / 60);
      expect(value).toBeLessThanOrEqual(1);
    }
    expect(value).toBeGreaterThan(0.999);
  });

  it("takes the same path whether the frames come fast or slow", () => {
    const once = approach(0, 1, 5, 0.5);
    const twice = approach(approach(0, 1, 5, 0.25), 1, 5, 0.25);
    expect(twice).toBeCloseTo(once, 10);
  });

  it("says when another frame would show nothing", () => {
    expect(arrived({ x: 0.0005, y: -0.001 }, { x: 0, y: 0 })).toBe(true);
    expect(arrived({ x: 0.01, y: 0 }, { x: 0, y: 0 })).toBe(false);
  });
});
