import { describe, expect, it } from "vitest";
import { pageLayout } from "./layout";

describe("pageLayout", () => {
  it("fits a portrait page into the window's height, in one page or in two, keeping the page's shape", () => {
    const one = pageLayout(800, 900, false, 0.707);
    expect(one.pageH).toBeLessThanOrEqual(900 - 134 + 1e-6);
    expect(one.pageW / one.pageH).toBeCloseTo(0.707, 3);
    expect(one.stageW).toBe(one.pageW);

    const two = pageLayout(1400, 900, true, 0.707);
    expect(two.pageW / two.pageH).toBeCloseTo(0.707, 3);
    expect(two.stageW).toBeCloseTo(two.pageW * 2, 6);
    // The arrows and the boards around the spread fit in the window's width.
    expect(two.stageW).toBeLessThanOrEqual(1400 - 256 + 1);
  });

  it("lets a landscape slide fill the width of a wide window, to a limit, and the width of a narrow one", () => {
    const wide = pageLayout(1954, 1397, false, 16 / 9);
    expect(wide.pageW).toBe(1500);
    expect(wide.pageH).toBeCloseTo(1500 / (16 / 9), 6);

    const phone = pageLayout(375, 812, false, 16 / 9);
    expect(phone.pageW).toBe(355);
    expect(phone.pageH).toBeCloseTo(355 / (16 / 9), 6);
  });

  it("leaves a single page on a wide window the room for the arrows at its sides, and gives a narrow one the whole width", () => {
    // 1100 is where the arrows appear: a slide must not run under them.
    const wide = pageLayout(1100, 900, false, 16 / 9, true);
    expect(wide.pageW).toBeLessThanOrEqual(1100 - 256 + 1e-6);
    expect(pageLayout(1100, 900, false, 16 / 9).pageW).toBeGreaterThan(wide.pageW);
    expect(pageLayout(700, 900, false, 16 / 9, false).pageW).toBe(680);
  });

  it("does not shrink a page below a size that can be read, whatever the window", () => {
    const tiny = pageLayout(200, 200, false, 0.8);
    expect(tiny.pageW).toBeGreaterThan(0);
    expect(tiny.pageH).toBeGreaterThan(0);
    expect(tiny.pageW / tiny.pageH).toBeCloseTo(0.8, 6);
  });
});
