import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Vitest's jsdom has no layout, so it cannot measure a hit area; the measurement itself is done in a real browser (getBoundingClientRect
 * of every link, button, checkbox, summary and field, at 375px and at desktop width, on every page; see CHANGELOG.md). What this test
 * keeps is the cause of a regression: a control given a size below the shared minimum, or the minimum itself being changed.
 */

/** The pages' own stylesheets, as the bundle holds them (the same set as typeScale.test.ts). */
const SHEETS = [
  "src/styles.css",
  ...readdirSync("src/styles").filter((name) => name.endsWith(".css")).map((name) => `src/styles/${name}`),
  "src/night/home.css",
  "src/night/sound.css",
  "src/globe/globe.css",
];

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = (css: string) => [...strip(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1]!.replace(/\s+/g, " ").trim(), body: m[2]! }));
const CONTROL_TAG = /^(a|button|summary|input|select|textarea)\b/;

/** The classes the components put on a link, button, summary or field. */
const components = import.meta.glob<string>("/src/**/*.tsx", { query: "?raw", import: "default", eager: true });
const controlClasses = (() => {
  const found = new Set<string>();
  for (const [file, source] of Object.entries(components)) {
    if (file.endsWith(".test.tsx")) continue;
    for (const match of source.matchAll(/<(?:a|button|summary|input|select|textarea)\b[^<]*?className=(?:"([^"]+)"|\{`([^`$]+))/g)) {
      for (const name of (match[1] ?? match[2] ?? "").split(/\s+/)) if (name) found.add(name);
    }
  }
  return found;
})();

/** The element a rule's selector ends on, without its states: "a.nav-cta" for ".nav-links a.nav-cta:hover". A pseudo-element is the drawn part of a control, not its hit area. */
const subject = (selector: string) => selector.split(/\s*[>+~]\s*|\s+/).pop()!;
const isPseudoElement = (selector: string) => /::/.test(subject(selector));
const targetsAControl = (selector: string) => {
  const last = subject(selector).replace(/:[a-z-]+(\([^)]*\))?/g, "");
  return CONTROL_TAG.test(last) || [...last.matchAll(/\.([\w-]+)/g)].some((m) => controlClasses.has(m[1]!));
};
const px = (value: string) => {
  const m = /^([\d.]+)(px|rem)$/.exec(value.trim());
  return m ? Number(m[1]) * (m[2] === "rem" ? 16 : 1) : undefined;
};

describe("the smallest hit area", () => {
  const root = strip(readFileSync("src/styles.css", "utf8"));

  it("is one token, 44px, named once in the root", () => {
    expect(root.match(/--hit:\s*[^;]+;/g)).toEqual(["--hit: 44px;"]);
    for (const path of SHEETS.filter((sheet) => sheet !== "src/styles.css")) {
      expect(strip(readFileSync(path, "utf8")), path).not.toMatch(/--hit\s*:/);
    }
  });

  it("is what the stylesheets use for a minimum, not a number of their own", () => {
    const literal: string[] = [];
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        for (const match of body.matchAll(/(?:^|;)\s*(min-height|min-width)\s*:\s*44px/g)) literal.push(`${path} ${selector}: ${match[1]}: 44px`);
      }
    }
    expect(literal).toEqual([]);
  });

  it("is not undercut by any rule that sizes a link, button, summary, checkbox or field", () => {
    const small: string[] = [];
    for (const path of SHEETS) {
      for (const { selector, body } of rules(readFileSync(path, "utf8"))) {
        if (selector.startsWith("@")) continue;
        for (const one of selector.split(",").map((part) => part.trim())) {
          if (isPseudoElement(one) || !targetsAControl(one)) continue;
          for (const size of body.matchAll(/(?:^|;)\s*(min-height|height|min-width|width)\s*:\s*([^;]+)/g)) {
            const value = px(size[2]!);
            if (value !== undefined && value < 44) small.push(`${path} ${one}: ${size[1]}: ${size[2]!.trim()}`);
          }
        }
      }
    }
    expect(small).toEqual([]);
  });

  it("is the box of a checkbox, drawn smaller inside it", () => {
    const find = (path: string, selector: string) => rules(readFileSync(path, "utf8")).filter((rule) => rule.selector === selector).map((rule) => rule.body).join(";");
    const box = find("src/styles.css", 'input[type="checkbox"]');
    expect(box).toMatch(/width:\s*var\(--hit\)/);
    expect(box).toMatch(/height:\s*var\(--hit\)/);
    expect(find("src/styles.css", 'input[type="checkbox"]::before')).toMatch(/width:\s*20px/);
  });

  it("is the height of the header's call to action and of every footer link", () => {
    const find = (path: string, selector: string) => rules(readFileSync(path, "utf8")).filter((rule) => rule.selector === selector).map((rule) => rule.body).join(";");
    expect(find("src/styles.css", ".nav-links a.nav-cta")).toMatch(/min-height:\s*var\(--hit\)/);
    expect(find("src/styles.css", ".brand-link")).toMatch(/min-height:\s*var\(--hit\)/);
    expect(find("src/styles/navigation.css", ".footer-col a")).toMatch(/min-height:\s*var\(--hit\)/);
    expect(find("src/styles/navigation.css", ".footer-col a")).toMatch(/min-width:\s*var\(--hit\)/);
  });
});
