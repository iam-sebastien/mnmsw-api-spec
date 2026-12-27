import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEaser, damp, EASE_RATE, finePointer } from "./ease";

describe("damp", () => {
  it("stays where it is for no time, and gets arbitrarily close to the target given long enough", () => {
    expect(damp(10, 50, 0)).toBe(10);
    expect(damp(10, 50, 5)).toBeCloseTo(50, 5);
  });

  it("closes on the target without passing it, from either side", () => {
    for (const seconds of [0.01, 0.05, 0.2, 1]) {
      const up = damp(0, 100, seconds);
      const down = damp(200, 100, seconds);
      expect(up).toBeGreaterThan(0);
      expect(up).toBeLessThan(100);
      expect(down).toBeGreaterThan(100);
      expect(down).toBeLessThan(200);
    }
  });

  it("covers the same share of the distance in the same time, whatever the frame rate (two half steps are one whole step)", () => {
    const whole = damp(0, 100, 0.1);
    const halves = damp(damp(0, 100, 0.05), 100, 0.05);
    expect(halves).toBeCloseTo(whole, 8);
  });

  it("takes about a tenth of a second to cover most of the way at the default rate", () => {
    expect(EASE_RATE).toBe(8);
    expect(damp(0, 1, 0.1)).toBeGreaterThan(0.5);
    expect(damp(0, 1, 0.5)).toBeGreaterThan(0.98);
  });

  it("does not run backwards for a negative time (a clock that went the wrong way)", () => {
    expect(damp(0, 100, -1)).toBe(0);
  });
});

describe("createEaser", () => {
  const queue: FrameRequestCallback[] = [];
  let clock = 0;
  const cancel = vi.fn();
  /** One frame, 16 ms on. Returns how many frames were waiting. */
  const frame = (milliseconds = 16) => {
    clock += milliseconds;
    const due = queue.splice(0);
    for (const callback of due) callback(performance.now() + clock);
    return due.length;
  };

  beforeEach(() => {
    queue.length = 0;
    clock = 0;
    cancel.mockClear();
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => queue.push(callback));
    vi.stubGlobal("cancelAnimationFrame", cancel);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the first target at once, with no frame asked for: a page that opens part way down starts there", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: true });

    easer.to(500);

    expect(shown).toEqual([500]);
    expect(queue).toHaveLength(0);
  });

  it("shows every target at once when easing is off (a touch screen)", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: false });

    easer.to(10);
    easer.to(20);
    easer.to(30);

    expect(shown).toEqual([10, 20, 30]);
    expect(queue).toHaveLength(0);
  });

  it("closes on a new target a frame at a time, never passes it, and lands on it exactly", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: true, epsilon: 0.5 });
    easer.to(0);
    easer.to(100);
    expect(shown).toEqual([0]);

    let frames = 0;
    while (queue.length && frames < 200) {
      frame();
      frames++;
    }

    expect(shown.length).toBeGreaterThan(3);
    expect(shown.at(-1)).toBe(100);
    for (let i = 1; i < shown.length; i++) {
      expect(shown[i]).toBeGreaterThanOrEqual(shown[i - 1]!);
      expect(shown[i]).toBeLessThanOrEqual(100);
    }
    expect(frames).toBeLessThan(60); // about a second at the most
    expect(queue).toHaveLength(0); // and then nothing more is asked for
  });

  it("follows a target that moves while it is on its way, with one frame in flight and not two", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: true });
    easer.to(0);

    easer.to(100);
    easer.to(150);
    easer.to(-50);

    expect(queue).toHaveLength(1);
    for (let i = 0; i < 200 && queue.length; i++) frame();
    expect(shown.at(-1)).toBe(-50);
  });

  it("takes no longer than a twentieth of a second for any one frame, so a tab that was away does not leap", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: true });
    easer.to(0);
    easer.to(1000);

    frame(10_000);

    expect(shown.at(-1)).toBeLessThan(1000);
    expect(shown.at(-1)).toBeCloseTo(damp(0, 1000, 0.05), 3);
  });

  it("jumps when told to (a resize), and gives up a frame that was on its way", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: true });
    easer.to(0);
    easer.to(100);

    easer.to(300, true);

    expect(shown.at(-1)).toBe(300);
    expect(cancel).toHaveBeenCalled();
  });

  it("stops where it is shown when stopped, and asks for nothing more", () => {
    const shown: number[] = [];
    const easer = createEaser((value) => shown.push(value), { smooth: true });
    easer.to(0);
    easer.to(100);
    frame();
    const at = shown.at(-1);

    easer.stop();

    expect(cancel).toHaveBeenCalled();
    expect(shown.at(-1)).toBe(at);
  });
});

describe("finePointer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks the browser whether there is a mouse or trackpad", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(pointer: fine)" }));
    expect(finePointer()).toBe(true);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(finePointer()).toBe(false);
  });

  it("is false where the browser cannot be asked", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(finePointer()).toBe(false);
  });
});
