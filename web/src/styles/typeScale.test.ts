import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The pages' own stylesheets, as the bundle holds them. */
const SHEETS = [
  "src/styles.css",
  ...readdirSync("src/styles").filter((name) => name.endsWith(".css")).map((name) => `src/styles/${name}`),
  "src/night/home.css",
  "src/night/sound.css",
  "src/globe/globe.css",
];

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = (css: string) => [...strip(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1]!.replace(/\s+/g, " ").trim(), body: m[2]! }));
const sizeOf = (body: string) => /font-size:\s*([^;}]+)/.exec(body)?.[1]?.trim();

describe("the type scale", () => {
  const root = strip(readFileSync("src/styles.css", "utf8"));

  it("names ten roles, once, in the root", () => {
    for (const role of ["label", "meta", "small", "body-sm", "body", "lede", "title", "heading", "figure", "display"]) {
      expect(root.match(new RegExp(`--fs-${role}:`, "g")), role).toHaveLength(1);
    }
  });

  it("sets nothing below 12px, the floor for tracked capitals, in any live stylesheet", () => {
    const small: string[] = [];
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        const size = sizeOf(body);
        const px = /^([\d.]+)(px|rem)$/.exec(size ?? "");
        if (px && Number(px[1]) * (px[2] === "rem" ? 16 : 1) < 12) small.push(`${path} ${selector}: ${size}`);
      }
    }
    expect(small).toEqual([]);
  });

  it("gives every card, step and row heading the same size", () => {
    const wanted = [".prog-block h2, .prog-paths h2"];
    const found = new Map<string, string | undefined>();
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        if (wanted.includes(selector) && sizeOf(body)) found.set(selector, sizeOf(body));
      }
    }
    expect([...found.keys()].sort()).toEqual([...wanted].sort());
    expect(new Set(found.values())).toEqual(new Set(["var(--fs-title)"]));
  });

  it("gives every page headline the display size", () => {
    const wanted = [".ph h1"];
    const found = new Map<string, string | undefined>();
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        if (wanted.includes(selector) && sizeOf(body)) found.set(selector, sizeOf(body));
      }
    }
    expect([...found.keys()].sort()).toEqual([...wanted].sort());
    expect(new Set(found.values())).toEqual(new Set(["var(--fs-display)"]));
  });

  it("lets the questions page, an index, take the smaller display step so its way in stays on the first screen", () => {
    const qa = rules(readFileSync("src/styles/interview.css", "utf8")).find((rule) => rule.selector === ".qa h1");
    expect(sizeOf(qa!.body)).toBe("var(--fs-display-sm)");
    expect(root).toMatch(/--fs-display-sm:/);
  });

  it("sets each role's leading and tracking once, in the root, and no tighter than -0.04em", () => {
    for (const role of ["display", "heading", "title", "figure"]) {
      expect(root.match(new RegExp(`--lh-${role}:`, "g")), `--lh-${role}`).toHaveLength(1);
      const ls = new RegExp(`--ls-${role}:\\s*(-?[\\d.]+)em`).exec(root);
      expect(ls, `--ls-${role}`).not.toBeNull();
      expect(Number(ls![1])).toBeGreaterThanOrEqual(-0.04);
    }
    const lhs = [...root.matchAll(/--lh-(display|heading|title|figure):\s*([\d.]+)/g)].map((m) => Number(m[2]));
    expect(Math.min(...lhs)).toBeGreaterThanOrEqual(1);
  });

  it("lets no live stylesheet track type tighter than -0.04em", () => {
    const tight: string[] = [];
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        const em = /letter-spacing:\s*(-?[\d.]+)em/.exec(body);
        if (em && Number(em[1]) < -0.04) tight.push(`${path} ${selector}: ${em[1]}em`);
      }
    }
    expect(tight).toEqual([]);
  });

  it("sets every heading, title and figure with its role's leading and tracking, never a value of its own", () => {
    const roleOf = (size: string | undefined) => /^var\(--fs-(display-sm|display|heading|title|figure)\)$/.exec(size ?? "")?.[1]?.replace("-sm", "");
    const own: string[] = [];
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        const role = roleOf(sizeOf(body));
        if (!role || selector === ".solis__h1") continue; // the environment page keeps its own serif display voice
        for (const [prop, token] of [["line-height", "lh"], ["letter-spacing", "ls"]] as const) {
          const value = new RegExp(`${prop}:\\s*([^;}]+)`).exec(body)?.[1]?.trim();
          if (value && value !== `var(--${token}-${role})`) own.push(`${path} ${selector}: ${prop} ${value}`);
        }
      }
    }
    expect(own).toEqual([]);
  });

  it("gives a heading that wraps a heading's leading, not the body's 1.65", () => {
    const base = strip(readFileSync("src/styles.css", "utf8"));
    expect(/(^|\n)h2, h3 \{ line-height: var\(--lh-title\); \}/.test(base)).toBe(true);
  });

  it("wraps running text so that a last line is never one word, and keeps headings balanced", () => {
    const base = strip(readFileSync("src/styles.css", "utf8"));
    expect(/\np, li, dd, blockquote, figcaption \{ text-wrap: pretty; \}/.test(base)).toBe(true);
    expect(/\nh1, h2, h3 \{[^}]*text-wrap: balance;/.test(base)).toBe(true);
  });

  it("stops prose at one reading width, a measure, and sets widths in em, never in ch", () => {
    expect(root).toMatch(/--measure:\s*32\.5em/);
    const inCh: string[] = [];
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        // A ch is the width of a zero: 0.68em in Instrument Sans and 0.56em in the local font shown before it loads, so a width
        // in ch moves every line when the font arrives. The book catalogue is set in Inter and keeps its own caps.
        const cap = /(?:^|[\s;])(?:max-width|min-width|width):\s*([\d.]+)ch/.exec(body);
        if (cap && !/^\.(cat-lede|cat-plans|cat-none)$/.test(selector) && !/run-board__|night-reel__clock/.test(selector) /* set in the system monospace, whose zero is the same wherever it is drawn */) inCh.push(`${path} ${selector}: ${cap[1]}ch`);
      }
    }
    expect(inCh).toEqual([]);
  });

  it("names a metric-matched local fallback for Instrument Sans, so the font arriving moves no line", () => {
    const faces = [...root.matchAll(/@font-face\s*\{([^}]*Instrument Sans Fallback[^}]*)\}/g)].map((m) => m[1]!);
    expect(faces.length).toBeGreaterThanOrEqual(3);
    for (const face of faces) {
      expect(face).toMatch(/src:\s*local\(/);
      for (const descriptor of ["size-adjust", "ascent-override", "descent-override", "line-gap-override"]) expect(face, descriptor).toContain(descriptor);
    }
    const stack = /--font-display:\s*([^;]+);/.exec(root)![1]!;
    expect(stack.indexOf("Instrument Sans Variable")).toBeGreaterThanOrEqual(0);
    expect(stack.indexOf("Instrument Sans Fallback")).toBeGreaterThan(stack.indexOf("Instrument Sans Variable"));
    expect(stack.indexOf("system-ui")).toBeGreaterThan(stack.indexOf("Instrument Sans Fallback"));
  });

  it("sets times in tabular figures so a ticking value does not jitter", () => {
    expect(/\ntime, \.tnum \{ font-variant-numeric: tabular-nums; \}/.test(root)).toBe(true);
  });

  it("keeps the foot of a page and the gap before it to one rhythm, not a stack of paddings", () => {
    const pages = strip(readFileSync("src/styles/pages.css", "utf8"));
    const nav = strip(readFileSync("src/styles/navigation.css", "utf8"));
    expect(/\.pf\s*\{[^}]*padding-block:\s*var\(--space-page\)/.test(pages)).toBe(true);
    expect(/\.site-footer\s*\{[^}]*margin-top:\s*var\(--space-block\)/.test(nav)).toBe(true);
  });
});
