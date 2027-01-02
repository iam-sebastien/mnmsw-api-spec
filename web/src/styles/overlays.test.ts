import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The body is locked while these are open (overflow: hidden, set in their components), and each also keeps a scroll that reaches its end from carrying on into the page behind. */
function rule(file: string, selector: string): string {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((match) => match[1]!.trim() === selector);
  if (!found) throw new Error(`${file} has no ${selector} rule`);
  return found[2]!;
}

describe("the overlays that cover the page", () => {
  it.each([
    ["src/styles/study-reader-ui.css", ".rdr"],
    ["src/styles/notebook.css", ".nb-back"],
    ["src/styles/notebook.css", ".nb-modal"],
  ])("%s %s contains its scroll", (file, selector) => {
    expect(rule(file, selector)).toMatch(/overscroll-behavior:\s*contain/);
  });
});
