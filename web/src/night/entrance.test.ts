import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/night/home.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("the home headline's entrance", () => {
  it("starts above nothing, so the browser counts the headline as painted from the first frame (from nothing it waited for the fade to end: 1.0 to 1.1 s, measured, against 0.1 s)", () => {
    const block = /@keyframes night-rise\s*\{([\s\S]*?\n\})/.exec(css)?.[1] ?? "";
    const from = /from\s*\{([^}]*)\}/.exec(block)?.[1] ?? "";
    const opacity = /opacity:\s*([0-9.]+)/.exec(from)?.[1];
    expect(opacity, "night-rise has no starting opacity").toBeDefined();
    expect(Number(opacity)).toBeGreaterThan(0);
    expect(Number(opacity)).toBeLessThan(1);
  });

  it("is still the one entrance the lines use, and only where motion is not declined", () => {
    const inside = /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.night-line\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(inside).toMatch(/animation:\s*night-rise\s+820ms/);
    expect(css.replace(/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.night-line\s*\{[^}]*\}/, "")).not.toMatch(/\.night-line\s*\{[^}]*animation/);
  });
});
