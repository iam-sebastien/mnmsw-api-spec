import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const root = strip(readFileSync("src/styles.css", "utf8"));

/** A token written as a six-digit hex in the root, as [r, g, b]. */
function token(name: string): number[] {
  const hex = new RegExp(`--${name}:\\s*#([0-9a-f]{6})`, "i").exec(root)?.[1];
  if (!hex) throw new Error(`--${name} is not a hex colour in the root`);
  return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

const channel = (value: number) => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe("the palette", () => {
  it("reads every piece of running text, on the page and on a raised panel, at 4.5 to 1 or better", () => {
    for (const text of ["ink", "muted"]) {
      for (const ground of ["bg", "bg-raised"]) {
        expect(contrast(token(text), token(ground)), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("reads the accent, and the two state colours, as text on the page and on a raised panel", () => {
    for (const colour of ["accent", "warn", "info"]) {
      for (const ground of ["bg", "bg-raised"]) {
        expect(contrast(token(colour), token(ground)), `${colour} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("reads the label of a solid accent button, at rest and hovered", () => {
    expect(contrast(token("on-accent"), token("accent")), "at rest").toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("on-accent"), token("accent-hover")), "hovered").toBeGreaterThanOrEqual(4.5);
  });

  it("keeps amber for warnings, apart from the accent and from the healthy state", () => {
    expect(root).toMatch(/--ok:\s*var\(--accent\)/);
    expect(root).not.toMatch(/--warn:\s*var\(--accent\)/);
    expect(token("warn")).not.toEqual(token("accent"));
  });
});
