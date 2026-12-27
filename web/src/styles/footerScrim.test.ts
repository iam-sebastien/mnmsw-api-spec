import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const channel = (value: number) => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe("the foot of every page", () => {
  const css = strip(readFileSync("src/styles/navigation.css", "utf8"));
  const root = strip(readFileSync("src/styles.css", "utf8"));
  const scrim = /\.site-footer::before\s*\{[^}]*linear-gradient\(to bottom, transparent, rgba\((\d+), (\d+), (\d+), (\.\d+|\d+(?:\.\d+)?)\) \d+px\)/.exec(css);
  const muted = /--muted:\s*#([0-9a-f]{6})/i.exec(root);

  it("lays a dark scrim under the links, over the glow", () => {
    expect(scrim).not.toBeNull();
    expect(muted).not.toBeNull();
  });

  it("holds the footer's text above 4.5 to 1 whatever sky is behind it, even a white one", () => {
    const [r, g, b, alpha] = [Number(scrim![1]), Number(scrim![2]), Number(scrim![3]), Number(scrim![4])];
    const hex = muted![1]!;
    const text = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
    // The scrim over the lightest possible sky: the worst case for light text.
    const behind = [r!, g!, b!].map((value) => value * alpha + 255 * (1 - alpha));
    expect(contrast(text, behind)).toBeGreaterThanOrEqual(4.5);
  });
});
