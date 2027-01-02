import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Vitest runs from the web folder, so these paths are relative to it.
const home = readFileSync("src/night/home.css", "utf8");
const transitions = readFileSync("src/styles/transitions.css", "utf8");
const html = readFileSync("index.html", "utf8");

/** The text of every `@media (prefers-reduced-motion: no-preference) { ... }` block, found by counting braces. */
function noPreferenceBlocks(css: string): string[] {
  const blocks: string[] = [];
  const opener = "@media (prefers-reduced-motion: no-preference) {";
  let from = css.indexOf(opener);
  while (from !== -1) {
    let depth = 1;
    let cursor = from + opener.length;
    while (depth > 0 && cursor < css.length) {
      if (css[cursor] === "{") depth += 1;
      if (css[cursor] === "}") depth -= 1;
      cursor += 1;
    }
    blocks.push(css.slice(from + opener.length, cursor - 1));
    from = css.indexOf(opener, cursor);
  }
  return blocks;
}

/** CSS with every no-preference block removed: what a visitor who asked for less motion would get. */
function withoutMotion(css: string): string {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let rest = plain;
  for (const block of noPreferenceBlocks(plain)) rest = rest.replace(`@media (prefers-reduced-motion: no-preference) {${block}}`, "");
  return rest;
}

describe("page transitions", () => {
  it("opt in to the browser's view transitions in the page's own head, before any script or stylesheet", () => {
    const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
    expect(head).toMatch(/<style>[\s\S]*@view-transition\s*{\s*navigation:\s*auto;/);
    // The browser decides when the new page is first shown: the rule has to be in the markup by then, not in a linked file.
    expect(html).not.toMatch(/<link[^>]+stylesheet[^>]*>[\s\S]*<style>/);
    expect(transitions).not.toMatch(/@view-transition/);
  });

  it("are only for people who have not asked for less motion: the opt-in is inside the no-preference block", () => {
    const inline = /<style>([\s\S]*?)<\/style>/.exec(html)![1];
    expect(noPreferenceBlocks(inline).join("\n")).toMatch(/@view-transition\s*{\s*navigation:\s*auto;/);
    expect(withoutMotion(inline).trim()).toBe("");
  });

  it("fade the old page out, quickly, over the new one, and do not cross-fade into a blank page", () => {
    expect(html).toMatch(/::view-transition-old\(root\)\s*{[^}]*animation:\s*page-leave\s+170ms/);
    expect(html).toMatch(/::view-transition-old\(root\)\s*{[^}]*z-index:\s*2/);
    expect(html).toMatch(/::view-transition-new\(root\)\s*{[^}]*animation:\s*none/);
    expect(html).toMatch(/@keyframes page-leave\s*{\s*to\s*{\s*opacity:\s*0;/);
  });

  it("fade each page's content in with opacity alone, only with motion allowed, and leave the home page's own arrival alone", () => {
    const inside = noPreferenceBlocks(transitions).join("\n");
    expect(inside).toMatch(/\.site-frame:not\(\[data-page="\/"\]\) \.site-content\s*{\s*animation:\s*page-enter\s+260ms/);
    expect(withoutMotion(transitions).replace(/@keyframes[^{]+{(?:[^{}]*{[^{}]*})*[^{}]*}/g, "")).not.toMatch(/animation\s*:/);
    const keyframes = /@keyframes page-enter\s*{([^}]*{[^}]*}[^}]*|[^}]*)}/.exec(transitions)![1];
    expect(keyframes).toContain("opacity");
    expect(keyframes).not.toContain("transform");
  });
});

describe("the headline arrival", () => {
  it("is motion, so it is only there for people who have not asked for less", () => {
    const inside = noPreferenceBlocks(home).join("\n");
    expect(inside).toMatch(/\.night-line\s*{[^}]*animation:\s*night-rise/);
    expect(withoutMotion(home)).not.toMatch(/\.night-line\s*{[^}]*animation\s*:/);
  });

  it("staggers by the number each line carries, and does not animate the heading itself (the flight owns that)", () => {
    expect(home).toMatch(/animation-delay:\s*calc\(80ms \+ var\(--line, 0\) \* 110ms\)/);
    expect(home).not.toMatch(/\.night-title\s*{[^}]*animation\s*:/);
  });

  it("starts from invisible and ends in place, so the finished headline is the plain one", () => {
    const keyframes = /@keyframes night-rise\s*{\s*from\s*{([^}]*)}\s*}/.exec(home)![1];
    expect(keyframes).toContain("opacity: 0");
    expect(keyframes).toContain("translateY");
    expect(home).toMatch(/animation:\s*night-rise\s+\d+ms[^;]*\bbackwards\b/);
  });
});
