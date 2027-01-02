import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Anything that runs for ever in CSS can only be stopped by the visitor's "pause motion" switch if the stylesheet names it: the switch puts
 * data-motion="still" on <html> and styles.css ends with one rule that switches each named loop off. The reader's own sheets have their own
 * "still" class (study-reader.css, .rdr--still) and are left to it.
 */
const OWN = /(portfolio|flashlight|home|study-reader)/;
const SHEETS = ["src/styles.css", ...readdirSync("src/styles").filter((n) => n.endsWith(".css") && !OWN.test(n)).map((n) => `src/styles/${n}`), "src/night/home.css"];
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
/** A selector list split at the commas that are not inside :is(), :has() and the like. */
function selectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of list) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === "," && depth === 0) { out.push(current.replace(/\s+/g, " ").trim()); current = ""; } else current += char;
  }
  return [...out, current.replace(/\s+/g, " ").trim()].filter(Boolean);
}

describe("motion, paused", () => {
  const still = /html\[data-motion="still"\][^{]*\{[^}]*animation:\s*none/g;
  const block = [...strip(readFileSync("src/styles.css", "utf8")).matchAll(/((?:html\[data-motion="still"\][^,{]*,\s*)*html\[data-motion="still"\][^,{]*)\{\s*animation:\s*none;?\s*\}/g)].map((m) => m[1]!).join(",");

  it("names, for the visitor's pause switch, every loop that runs for ever in a live stylesheet", () => {
    const loops: string[] = [];
    for (const path of SHEETS) {
      // A selector (with its at-rules flattened) whose declarations include `infinite`.
      for (const m of strip(readFileSync(path, "utf8")).matchAll(/([^{}@]+)\{([^{}]*animation:[^;}]*infinite[^;}]*)[;}]/g)) {
        for (const selector of selectors(m[1]!)) {
          // A loop that starts only on hover or focus is stopped by the switch through :not([data-motion="still"]) in its own selector.
          if (/data-motion/.test(selector)) continue;
          loops.push(selector);
        }
      }
    }
    expect(loops.length).toBeGreaterThan(0);
    const missing = loops.filter((selector) => !block.includes(selector));
    expect(missing).toEqual([]);
    expect(still.source.length).toBeGreaterThan(0);
  });

  it("settles a block into view over no more than 16px, and not at all while the visitor has paused motion", () => {
    const css = strip(readFileSync("src/styles/navigation.css", "utf8"));
    const keyframes = /@keyframes settle\s*\{\s*from\s*\{[^}]*translate:\s*0\s+(\d+)px/.exec(css);
    expect(keyframes).not.toBeNull();
    expect(Number(keyframes![1])).toBeLessThanOrEqual(16);
    expect(css).toMatch(/html:not\(\[data-motion="still"\]\) \.site-content :is\(/);
  });
});
