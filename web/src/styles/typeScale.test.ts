import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The pages' own stylesheets, as the bundle holds them. The old Eagle and portfolio sheets are not imported, so they are not held to this. */
const SHEETS = [
  "src/styles.css",
  ...readdirSync("src/styles").filter((name) => name.endsWith(".css")).map((name) => `src/styles/${name}`),
  "src/night/home.css",
  "src/night/sound.css",
  "src/sky/flight.css",
  "src/morph/morph.css",
  "src/globe/globe.css",
].filter((path) => !/(portfolio|home|flashlight)\.css$/.test(path) || path.startsWith("src/night/"));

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
    const wanted = [".dock__card h2", ".gates__card h2", ".rail h2", ".belt h2", ".tiles h2", ".run-step h2", ".drill-steps h2", ".admission-request h2"];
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
    const wanted = [".ph h1", ".live-page__head h1", ".explore-intro h1"];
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

  it("keeps the foot of a page and the gap before it to one rhythm, not a stack of paddings", () => {
    const pages = strip(readFileSync("src/styles/pages.css", "utf8"));
    const nav = strip(readFileSync("src/styles/navigation.css", "utf8"));
    expect(/\.pf\s*\{[^}]*padding-block:\s*var\(--space-page\)/.test(pages)).toBe(true);
    expect(/\.site-footer\s*\{[^}]*margin-top:\s*var\(--space-block\)/.test(nav)).toBe(true);
  });
});
