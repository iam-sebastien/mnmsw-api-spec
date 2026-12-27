import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Vitest runs from the web folder, so these paths are relative to it.
const raw = readFileSync("src/night/scrub.css", "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
const home = readFileSync("src/night/NightHome.tsx", "utf8");
const homeCss = readFileSync("src/night/home.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The text between the braces that open at `opener`, found by counting braces. */
function blockAfter(source: string, opener: string): string {
  const start = source.indexOf(opener);
  expect(start).toBeGreaterThan(-1);
  let depth = 1;
  let cursor = start + opener.length;
  while (depth > 0 && cursor < source.length) {
    if (source[cursor] === "{") depth += 1;
    if (source[cursor] === "}") depth -= 1;
    cursor += 1;
  }
  return source.slice(start + opener.length, cursor - 1);
}

const motion = blockAfter(css, "@media (prefers-reduced-motion: no-preference) {");
const supported = blockAfter(motion, "@supports (animation-timeline: view()) {");
const SECTIONS = [".night-window", ".night-ledger > li", ".night-close h2"];

function rule(selector: string): string {
  const at = supported.indexOf(`${selector} {`);
  expect(at, `${selector} has a rule`).toBeGreaterThan(-1);
  return blockAfter(supported.slice(at), `${selector} {`);
}

describe("the home page's sections below the flight, tied to the scroll bar", () => {
  it("are on the page, and the page loads the sheet", () => {
    expect(home).toContain('import "./scrub.css";');
  });

  it("time the ledger's rows against the page, not against their own panel: the panel clips, and is not a scroll container", () => {
    const panel = /\.night-ledger\s*{([^}]*)}/.exec(homeCss)![1]!;
    expect(panel).toMatch(/overflow:\s*clip;/);
    expect(panel).not.toMatch(/overflow(?:-[xy])?:\s*(?:hidden|auto|scroll)/);
    // The same goes for anything the animated sections sit inside on the home page.
    for (const selector of [".night-home", ".night-run", ".night-tiles", ".night-close"]) {
      const body = new RegExp(`${selector.replace(".", "\\.")}\\s*{([^}]*)}`).exec(homeCss)?.[1] ?? "";
      expect(body, `${selector} is not a scroll container`).not.toMatch(/overflow(?:-[xy])?:\s*(?:hidden|auto|scroll)/);
    }
  });

  it("are only for visitors who have not asked for less motion, and only in a browser that can tie an animation to a scroll position", () => {
    // Everything in the sheet sits inside the two conditions: take them out and nothing is left.
    expect(css.replace(`@media (prefers-reduced-motion: no-preference) {${motion}}`, "").trim()).toBe("");
    expect(motion.replace(`@supports (animation-timeline: view()) {${supported}}`, "").trim()).toBe("");
  });

  it("move the run window, the ledger's rows and the closing heading, each along its own way into the screen", () => {
    for (const selector of SECTIONS) {
      const body = rule(selector);
      expect(body).toMatch(/animation-timeline:\s*view\(\);/);
      expect(body).toMatch(/animation-range:\s*entry \d+% entry \d+%;/);
      expect(body).toMatch(/animation:\s*[a-z-]+\s+linear\s+backwards;/);
    }
  });

  it("start as a section's top edge enters the screen and are done once most of it is in, so a section is whole before it is read", () => {
    for (const selector of SECTIONS) {
      const [, from, to] = /animation-range:\s*entry (\d+)% entry (\d+)%;/.exec(rule(selector))!;
      expect(Number(from)).toBe(0);
      expect(Number(to)).toBeLessThanOrEqual(90);
      expect(Number(to)).toBeGreaterThanOrEqual(60);
    }
  });

  it("never hold a section down after the range: the fill is backwards, so the section's own styles (its hover, its transitions) apply once it has arrived", () => {
    expect(supported).not.toMatch(/animation-fill-mode|\bforwards\b|\bboth\b/);
  });

  it("end on the plain look and ask the compositor for nothing but opacity and transform", () => {
    const keyframes = [...supported.matchAll(/@keyframes ([a-z-]+) {/g)].map((match) => match[1]!);
    expect(keyframes).toEqual(["night-window-in", "night-row-in", "night-close-in"]);
    for (const name of keyframes) {
      const body = blockAfter(supported, `@keyframes ${name} {`);
      const to = /to\s*{([^}]*)}/.exec(body)![1]!;
      expect(to).toMatch(/opacity:\s*1;/);
      expect(to).toMatch(/transform:\s*none;/);
      expect(body.replace(/\s/g, "")).not.toMatch(/(?:width|height|top|left|right|bottom|margin|padding|box-shadow|filter):/);
    }
  });

  it("only make things smaller or lower to start with, so no section ever sticks out of its column or the page", () => {
    const window = blockAfter(supported, "@keyframes night-window-in {");
    expect(/scale\(([\d.]+)\)/.exec(window)![1]).toSatisfy((scale: string) => Number(scale) <= 1);
    for (const name of ["night-row-in", "night-close-in"]) {
      expect(blockAfter(supported, `@keyframes ${name} {`)).toMatch(/translateY\(\d+px\)/);
    }
  });
});
