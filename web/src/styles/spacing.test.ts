import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The evidence pages and the page frame run on a 4px grid: a margin, a padding or a gap in px is a multiple of 4 (1 to 3px are hairlines
 * and optical nudges). The sheets that copy a reference the owner pointed to (skills, the books and the interview pages, the
 * Solis page, the home page) keep the spacing they were measured at, and so are not held to it.
 */
const KEEP = /(portfolio|flashlight|home|solis|skills|interview|notebook|notes|study|books)/;
const SHEETS = ["src/styles.css", ...readdirSync("src/styles").filter((name) => name.endsWith(".css") && !KEEP.test(name)).map((name) => `src/styles/${name}`)];

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const DECLARATION = /(?:^|[;{\s])((?:margin|padding)(?:-[a-z]+)?|gap|row-gap|column-gap)\s*:\s*([^;{}]+);/g;

/** Every px length in a spacing value, outside any function (a clamp or calc scales on its own). */
function outside(value: string): number[] {
  let depth = 0;
  const found: number[] = [];
  for (const part of value.match(/\(|\)|[^()]+/g) ?? []) {
    if (part === "(") depth++;
    else if (part === ")") depth--;
    else if (depth === 0) for (const m of part.matchAll(/(?<![\w.#-])(-?\d+(?:\.\d+)?)px/g)) found.push(Number(m[1]));
  }
  return found;
}

describe("the spacing grid", () => {
  it("keeps every margin, padding and gap on the evidence pages to multiples of 4px", () => {
    const off: string[] = [];
    for (const path of SHEETS) {
      for (const m of strip(readFileSync(path, "utf8")).matchAll(DECLARATION)) {
        for (const px of outside(m[2]!)) if (Math.abs(px) > 3 && px % 4 !== 0) off.push(`${path} ${m[1]}: ${m[2]!.trim()}`);
      }
    }
    expect(off).toEqual([]);
  });

  it("starts and ends every page frame at --space-page", () => {
    const css = strip(readFileSync("src/styles.css", "utf8"));
    expect(/\.page\s*\{[^}]*padding-block:\s*var\(--space-page\)\s*;/.test(css)).toBe(true);
    expect(/\.pf\s*\{[^}]*padding-block:\s*var\(--space-page\)/.test(strip(readFileSync("src/styles/pages.css", "utf8")))).toBe(true);
  });
});
