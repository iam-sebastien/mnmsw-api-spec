import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BAR_AT, CENTRED_BY, DRIFT_PER_PX, EYE, FADED, GROWN_BY, PUSH, flightLook, ramp, windowScale } from "./flight";
import { FRAGMENT } from "./shaders";

const VIEWPORT = 800;
const HEIGHT = 2240; // 280% of the window, as the stylesheet makes the stage (the first test below reads it from there)
const SPAN = HEIGHT - VIEWPORT;
/** Where the stage's top is when the camera has gone this far. */
const at = (progress: number) => flightLook(-progress * SPAN, HEIGHT, VIEWPORT);

describe("ramp", () => {
  it("is 0 before it starts, 1 after it ends, and smooth between", () => {
    expect(ramp(0.2, 0.6, 0)).toBe(0);
    expect(ramp(0.2, 0.6, 1)).toBe(1);
    expect(ramp(0.2, 0.6, 0.4)).toBeCloseTo(0.5, 5);
    expect(ramp(0.2, 0.6, 0.3)).toBeLessThan(0.25); // slow at the start
  });

  it("runs backwards when its ends are given the other way round", () => {
    expect(ramp(0.9, 0.5, 0.4)).toBe(1);
    expect(ramp(0.9, 0.5, 1)).toBe(0);
  });
});

describe("the camera", () => {
  it("starts at the window's size on the wall, and ends at seven times that, only growing", () => {
    expect(windowScale(0)).toBe(1);
    expect(windowScale(GROWN_BY)).toBeCloseTo(7, 8);
    expect(windowScale(1)).toBeCloseTo(7, 8);
    expect(windowScale(-1)).toBe(1);
    let last = 0;
    for (let step = 0; step <= 100; step++) {
      const size = windowScale(step / 100);
      expect(size).toBeGreaterThanOrEqual(last);
      last = size;
    }
  });

  it("shows the first nudge of the wheel at once: the window is a fifth bigger within 5% of the flight and about 1.7 times within a tenth", () => {
    expect(windowScale(0.05)).toBeGreaterThan(1.2);
    expect(windowScale(0.1)).toBeGreaterThan(1.6);
    // In the window's own pixels: that is within a hundred and sixty of a 900px window's scroll.
    expect(0.1 * (HEIGHT - VIEWPORT)).toBeLessThanOrEqual(0.2 * VIEWPORT);
  });

  it("has the frame off a wide screen by the time the window is in the middle of it: a 16:10 screen's corners are 4.6 window-widths out", () => {
    expect(windowScale(CENTRED_BY)).toBeGreaterThan(4.6);
    expect(windowScale(CENTRED_BY - 0.1)).toBeLessThan(4.6); // and it is still in view a tenth earlier, so the passing of the glass is seen
  });

  it("is the shader's own curve: the shader reads the same two figures and takes the power of 1.5 as u times its square root", () => {
    expect(FRAGMENT).toContain(`float u = clamp(P/${GROWN_BY.toFixed(2)}, 0.0, 1.0);`);
    expect(FRAGMENT).toContain("float sc = 1.0 + 6.0*u*sqrt(u);");
    expect(FRAGMENT).toContain(`smoothstep(0.0, ${CENTRED_BY.toFixed(2)}, P)`);
  });

  it("turns the header into the site's bar when the frame's top edge passes the header's foot, about 1.6 times the wall size at 1440 by 900", () => {
    expect(windowScale(BAR_AT)).toBeGreaterThanOrEqual(1.6);
    expect(windowScale(BAR_AT - 0.02)).toBeLessThan(1.6);
  });
});

describe("the clouds' drift with the page", () => {
  it("is nothing through the whole flight, so the sky under the line is the one the line was measured on", () => {
    for (const progress of [0, 0.3, 0.7, 0.99, 1]) expect(at(progress).drift).toBe(0);
  });

  it("starts as the stage ends and grows with every pixel scrolled past it", () => {
    const past = (pixels: number) => flightLook(-SPAN - pixels, HEIGHT, VIEWPORT).drift;

    expect(past(0)).toBe(0);
    expect(past(100)).toBeCloseTo(100 * DRIFT_PER_PX, 10);
    expect(past(1000)).toBeCloseTo(1000 * DRIFT_PER_PX, 10);
    expect(past(2000)).toBeGreaterThan(past(1000));
  });

  it("is about a cloud's width for each screen of scrolling, and is not touched by the viewport's size", () => {
    expect(DRIFT_PER_PX * VIEWPORT).toBeGreaterThan(0.5);
    expect(DRIFT_PER_PX * VIEWPORT).toBeLessThan(1.5);
    expect(flightLook(-SPAN - 500, HEIGHT, VIEWPORT).drift).toBe(flightLook(-SPAN - 500, HEIGHT, VIEWPORT).drift);
  });

  it("is read by the shader where the deck's depth is set, and by nothing else", () => {
    expect(FRAGMENT).toContain("uniform float uDrift;");
    expect(FRAGMENT).toContain("vec2 w = vec2(p.x*z, z + uTime*0.04 + uDrift);");
    expect(FRAGMENT.split("uDrift").length - 1).toBe(2);
  });
});

describe("the flight", () => {
  it("starts at the cabin wall: the words in place, the line in the sky not yet there, the header bare", () => {
    const start = at(0);

    expect(start.progress).toBe(0);
    expect(start.hero).toBe(1);
    expect(start.heroShift).toBeCloseTo(0, 5);
    expect(start.beyond).toBe(0);
    expect(start.bar).toBe(false);
  });

  it("holds at the wall while the stage has not reached the top, and at the sky once it has left", () => {
    expect(flightLook(300, HEIGHT, VIEWPORT).progress).toBe(0);
    expect(flightLook(-5000, HEIGHT, VIEWPORT).progress).toBe(1);
  });

  it("takes the words off the wall early, sliding them left as they go", () => {
    expect(at(0.06).hero).toBeLessThan(1);
    expect(at(0.06).heroShift).toBeLessThan(0);
    expect(at(0.13).hero).toBe(0);
    expect(at(0.13).heroShift).toBe(-48);
  });

  it("sends the words on the wall toward the glass as the camera goes at them, and the line in the sky in from far off", () => {
    expect(at(0).heroDepth).toBe(0);
    expect(at(0.06).heroDepth).toBeGreaterThan(0);
    expect(at(0.06).heroDepth).toBeLessThan(PUSH);
    expect(at(0.13).heroDepth).toBe(PUSH);
    expect(at(0.5).beyondDepth).toBe(-PUSH);
    expect(at(0.6).beyondDepth).toBeLessThan(0);
    expect(at(0.6).beyondDepth).toBeGreaterThan(-PUSH);
    expect(at(0.7).beyondDepth).toBe(0);
    expect(at(1).beyondDepth).toBe(0);
  });

  it("never pushes a layer to the glass itself, so a word is never drawn at infinity or behind the viewer", () => {
    expect(PUSH).toBeLessThan(EYE * 0.5);
    expect(EYE - PUSH).toBeGreaterThan(0);
  });

  it("brings the line in after the camera is through the glass, and keeps it", () => {
    expect(at(0.5).beyond).toBe(0);
    expect(at(0.6).beyond).toBeGreaterThan(0);
    expect(at(0.6).beyond).toBeLessThan(1);
    expect(at(0.7).beyond).toBe(1);
    expect(at(1).beyond).toBe(1);
    expect(at(1).beyondShift).toBe(0);
  });

  it("has the line read before the flight is three quarters of the way through, so the sky is not a long wait", () => {
    expect(at(0.75).beyond).toBe(1);
    // In the window's own pixels: the line is fully there within a screen and a half of scrolling.
    expect(0.7 * (HEIGHT - VIEWPORT)).toBeLessThanOrEqual(1.5 * VIEWPORT);
  });

  it("says to scroll on the first screen, and takes that back with the first scroll", () => {
    expect(at(0).cue).toBe(1);
    expect(at(0.02).cue).toBeLessThan(1);
    expect(at(0.04).cue).toBe(0);
    expect(at(0.5).cue).toBe(0);
    expect(at(1).cue).toBe(0);
  });

  it("never has the hint to scroll and the line in the sky together", () => {
    for (let step = 0; step <= 100; step += 1) {
      const look = at(step / 100);
      expect(Math.min(look.cue, look.beyond)).toBe(0);
    }
  });

  it("is as long as the tests here suppose: the stage is 280% of the window in the stylesheet", () => {
    const css = readFileSync("src/sky/flight.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(/\.night-stage\[data-flying\]\s*\{[^}]*height:\s*280svh/);
    expect(HEIGHT).toBe(2.8 * VIEWPORT);
  });

  it("never shows the two layers of words at once", () => {
    for (let step = 0; step <= 100; step += 1) {
      const look = at(step / 100);
      expect(Math.min(look.hero, look.beyond)).toBe(0);
    }
  });

  it("turns the header into the site's own bar once the window has grown under it", () => {
    expect(at(BAR_AT - 0.01).bar).toBe(false);
    expect(at(BAR_AT).bar).toBe(true);
    expect(at(0.9).bar).toBe(true);
  });

  it("keeps the sky bright for watching until the stage leaves, then pulls it down for reading", () => {
    expect(at(0).dim).toBe(0);
    expect(at(1).dim).toBe(0);
    // The stage's bottom edge is still at the window's bottom edge.
    expect(flightLook(-SPAN, HEIGHT, VIEWPORT).dim).toBe(0);
    // Half way out of the window, and then gone.
    expect(flightLook(-SPAN - 400, HEIGHT, VIEWPORT).dim).toBeGreaterThan(0.3);
    expect(flightLook(-SPAN - 400, HEIGHT, VIEWPORT).dim).toBeLessThan(1);
    expect(flightLook(-SPAN - VIEWPORT * 0.8, HEIGHT, VIEWPORT).dim).toBe(1);
  });

  it("is a pure function of where the page is, so scrolling back plays it backwards", () => {
    const forward = [0.1, 0.3, 0.6, 0.9].map((progress) => at(progress));
    const backward = [0.9, 0.6, 0.3, 0.1].map((progress) => at(progress)).reverse();

    expect(backward).toEqual(forward);
  });

  it("leaves a faded layer well below what an eye could see", () => {
    expect(FADED).toBeLessThanOrEqual(0.02);
  });

  it("does not divide by zero when the stage is no taller than the window", () => {
    const look = flightLook(-10, 800, 800);

    expect(Number.isFinite(look.progress)).toBe(true);
    expect(look.progress).toBe(1);
  });
});
