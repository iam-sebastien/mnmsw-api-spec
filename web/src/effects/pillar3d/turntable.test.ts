import { describe, expect, it } from "vitest";
import {
  HOVER_SPIN,
  SMOOTHING,
  TURN_STEP,
  YAW_RANGE,
  advance,
  createTurntable,
  fitDistance,
  hover,
  pointerYaw,
  release,
  shortestDelta,
  snap,
  targetAngle,
  turnBy,
} from "./turntable";

const rect = { left: 100, width: 200 };

function run(turntable: ReturnType<typeof createTurntable>, seconds: number, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) advance(turntable, dt);
}

describe("shortest angle", () => {
  it("never goes the long way round", () => {
    expect(shortestDelta(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(shortestDelta(0, (3 * Math.PI) / 2)).toBeCloseTo(-Math.PI / 2);
    expect(shortestDelta(0, 7 * Math.PI)).toBeCloseTo(Math.PI, 5);
    expect(Math.abs(shortestDelta(1, 1 + 40 * Math.PI))).toBeLessThan(1e-9);
  });
});

describe("pointer yaw", () => {
  it("is zero in the middle and +/- the range at the edges, and stops there", () => {
    expect(pointerYaw(200, rect)).toBeCloseTo(0);
    expect(pointerYaw(100, rect)).toBeCloseTo(-YAW_RANGE);
    expect(pointerYaw(300, rect)).toBeCloseTo(YAW_RANGE);
    expect(pointerYaw(-500, rect)).toBeCloseTo(-YAW_RANGE);
    expect(pointerYaw(900, rect)).toBeCloseTo(YAW_RANGE);
    expect(pointerYaw(250, rect)).toBeCloseTo(YAW_RANGE / 2);
  });

  it("is zero for an artwork with no width", () => {
    expect(pointerYaw(150, { left: 100, width: 0 })).toBe(0);
  });
});

describe("turntable", () => {
  it("rests where it started", () => {
    const turntable = createTurntable();
    expect(advance(turntable, 1 / 60)).toBe(false);
    expect(turntable.angle).toBe(0);
  });

  it("follows the pointer's yaw while hovered, and keeps turning when the pointer pauses", () => {
    const turntable = createTurntable();
    hover(turntable, 0.5);
    run(turntable, 1);
    const afterOneSecond = turntable.angle;
    expect(afterOneSecond).toBeGreaterThan(0.5);

    run(turntable, 1);
    expect(turntable.angle - afterOneSecond).toBeCloseTo(HOVER_SPIN, 1);
    expect(advance(turntable, 1 / 60)).toBe(true);
  });

  it("lags its target by roughly speed over smoothing, not by a whole turn", () => {
    const turntable = createTurntable();
    hover(turntable, 0);
    run(turntable, 2);
    expect(targetAngle(turntable) - turntable.angle).toBeCloseTo(HOVER_SPIN / SMOOTHING, 1);
  });

  it("returns by the short way after a long hover, instead of rewinding the turns it spun", () => {
    const turntable = createTurntable();
    hover(turntable, 0);
    run(turntable, 60); // 60 s at 0.58 rad/s is about 5.5 full turns
    expect(turntable.angle).toBeGreaterThan(30);

    release(turntable);
    let travelled = 0;
    let previous = turntable.angle;
    let moving = true;
    for (let frame = 0; moving && frame < 600; frame += 1) {
      moving = advance(turntable, 1 / 60);
      travelled += Math.abs(turntable.angle - previous);
      previous = turntable.angle;
    }

    expect(moving).toBe(false);
    expect(travelled).toBeLessThanOrEqual(Math.PI + 0.01);
    expect(shortestDelta(turntable.angle, 0)).toBeCloseTo(0, 2);
  });

  it("settles after release and reports it", () => {
    const turntable = createTurntable();
    hover(turntable, -0.7);
    run(turntable, 1);
    release(turntable);
    expect(turntable.spin).toBe(0);
    expect(turntable.yaw).toBe(0);

    let frames = 0;
    while (advance(turntable, 1 / 60) && frames < 600) frames += 1;
    expect(frames).toBeLessThan(600);
    expect(Math.abs(shortestDelta(turntable.angle, targetAngle(turntable)))).toBeLessThan(1e-9);
  });

  it("turns by one step per press and moves toward the new resting angle", () => {
    const turntable = createTurntable();
    turnBy(turntable);
    expect(turntable.base).toBeCloseTo(TURN_STEP);
    run(turntable, 1);
    expect(turntable.angle).toBeCloseTo(TURN_STEP, 2);

    turnBy(turntable, -TURN_STEP);
    expect(turntable.base).toBeCloseTo(0);
  });

  it("composes a pointer's yaw with the resting angle", () => {
    const turntable = createTurntable();
    turnBy(turntable);
    hover(turntable, 0.4);
    expect(targetAngle(turntable)).toBeCloseTo(TURN_STEP + 0.4);
  });

  it("snaps to the resting angle for reduced motion", () => {
    const turntable = createTurntable();
    hover(turntable, 0.6);
    run(turntable, 1);
    turnBy(turntable);
    snap(turntable);

    expect(turntable.angle).toBeCloseTo(TURN_STEP);
    expect(turntable.yaw).toBe(0);
    expect(turntable.spin).toBe(0);
  });
});

describe("camera fit", () => {
  it("is limited by the height of a wide frame and the width of a narrow one", () => {
    const wide = fitDistance(1.2, 30, 2);
    const square = fitDistance(1.2, 30, 1);
    const narrow = fitDistance(1.2, 30, 0.5);

    expect(wide).toBeCloseTo(square);
    expect(narrow).toBeGreaterThan(square);
    expect(square).toBeCloseTo(1.2 / Math.sin((15 * Math.PI) / 180));
  });

  it("leaves the whole sphere inside the frame", () => {
    const radius = 1.2;
    const aspect = 0.7;
    const distance = fitDistance(radius, 30, aspect);
    const halfHeight = Math.tan((15 * Math.PI) / 180) * distance;
    const halfWidth = halfHeight * aspect;
    expect(Math.min(halfHeight, halfWidth)).toBeGreaterThanOrEqual(radius);
  });
});
