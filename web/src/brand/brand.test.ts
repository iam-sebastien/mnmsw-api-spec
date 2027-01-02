import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import brandJson from "./brand.json";
import { BRAND, pageTitle } from "./brand";
import { NAVIGATION } from "../content/navigation";
import { fillBrand, fillNoscriptLinks } from "./brandHtml";

describe("the brand", () => {
  it("is named bashdojo, the same bare word as its slug, and never says the domain", () => {
    expect(brandJson.name).toBe("bashdojo");
    expect(BRAND.suffix).toBe("");
    expect(brandJson.slug).toBe("bashdojo");
    expect(BRAND.name).toBe(brandJson.name);
    expect(BRAND.slug).toBe(brandJson.slug);
    expect(brandJson.formerNames).not.toContain(brandJson.name);
    expect(brandJson.formerNames).not.toContain(brandJson.slug);
  });

  it("is one name, split where the accent starts and where the slug ends", () => {
    expect(BRAND.name.startsWith(BRAND.slug)).toBe(true);
    expect(BRAND.plain + BRAND.accent + BRAND.suffix).toBe(BRAND.name);
    expect(BRAND.plain + BRAND.accent).toBe(BRAND.slug);
    expect(BRAND.plain.length).toBeGreaterThan(0);
    expect(BRAND.accent.length).toBeGreaterThan(0);
  });

  it("titles the home page with the name and tagline, and an inner page with its own name first", () => {
    expect(BRAND.homeTitle).toBe("bashdojo | A homelab run like production");
    expect(BRAND.homeTitle).toBe(`${BRAND.name} | ${BRAND.tagline}`);
    expect(pageTitle("Skills")).toBe("Skills · bashdojo");
    expect(pageTitle("Skills")).toBe(`Skills · ${BRAND.name}`);
  });

  it("says who built it, from the owner's name", () => {
    expect(BRAND.authorLine).toBe(`Built and run by ${brandJson.owner}`);
  });

  it("gives index.html its title, description and favicon, escaped, from the one place", () => {
    const served = fillBrand(indexHtml, "/ui/");
    expect(served).not.toMatch(/%BRAND_/);
    expect(served).toContain(`<title>${BRAND.homeTitle}</title>`);
    expect(served).toContain('href="/ui/favicon.svg"');
    expect(fillBrand("%BRAND_DESCRIPTION%", "/")).toBe(BRAND.description.replaceAll("&", "&amp;").replaceAll('"', "&quot;"));
    expect(fillBrand('<a href="%BRAND_FAVICON%">', "/")).toBe('<a href="/favicon.svg">');
  });

  it("refuses a place that brand.json does not fill, rather than serving a raw placeholder", () => {
    expect(() => fillBrand("%BRAND_NOPE%", "/")).toThrow(/BRAND_NOPE/);
  });

  it("keeps the old site name out of the page's own markup", () => {
    expect(indexHtml).not.toMatch(/Sebastien|Platform Engineering Lab|platform-mark/);
  });

  it("tells a browser that runs no script the name, one true sentence and the main pages as links on this site", () => {
    const served = fillNoscriptLinks(fillBrand(indexHtml, "/ui/"), NAVIGATION);
    expect(served).not.toMatch(/%NOSCRIPT_|%BRAND_/);
    const note = /<noscript>([\s\S]*?)<\/noscript>/.exec(served)?.[1] ?? "";
    expect(note).toContain(`<h1>${BRAND.name}</h1>`);
    expect(note.match(/<p>/g)).toHaveLength(1);
    expect(note).toContain("draws its pages with JavaScript");
    // Every way in the header has, in its order, as a path on this site: no host, no scheme, no protocol-relative address.
    const links = [...note.matchAll(/<a href="([^"]*)">([^<]*)<\/a>/g)].map((match) => [match[1], match[2]]);
    expect(links).toEqual(NAVIGATION.map(([href, label]) => [href, label.replace("&", "&amp;")]));
    for (const [href] of links) expect(href, String(href)).toMatch(/^\/([a-z]|$)/);
    expect(note).not.toMatch(/https?:|\/\/|www\./i);
    // It is the only h1 the shell has: the page's own comes from script, which is not running when this is shown.
    expect(served.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it("writes its links from the escaped name and path, so nothing a label holds can open a tag", () => {
    const served = fillNoscriptLinks("<ul>%NOSCRIPT_LINKS%</ul>", [['/a"><script>', "<b>&"]]);
    expect(served).toBe('<ul><li><a href="/a&quot;&gt;&lt;script&gt;">&lt;b&gt;&amp;</a></li></ul>');
  });
});
