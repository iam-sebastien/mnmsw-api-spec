import { describe, expect, it } from "vitest";
import { SKILLS, SUMMARY } from "./hiring";
import { PLATFORM_PAGES } from "./platform";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;
/* Every page the site serves and links to. */
const ROUTES = ["/about", "/environment"];
const PAGES = new Set<string>(["/", ...ROUTES]);

/** An internal link must reach a page this site serves. None of the pages linked to has anchors to check. */
function expectInternalLinkResolves(href: string) {
  const [path, anchor] = href.split("#");
  expect(PAGES, href).toContain(path);
  if (!anchor) return;
  throw new Error(`no anchors are known on ${path}`);
}

describe("hiring content", () => {
  it("keeps the summary short enough to read in thirty seconds", () => {
    expect(SUMMARY.length).toBeLessThanOrEqual(4);
    expect(SUMMARY.join(" ").split(/\s+/).length).toBeLessThan(160);
  });

  it("maps every skill to files in the public repositories, and to a page on this site where one explains it", () => {
    expect(SKILLS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(SKILLS.map((skill) => skill.skill)).size).toBe(SKILLS.length);
    for (const skill of SKILLS) {
      if (skill.page) expectInternalLinkResolves(skill.page.href);
      expect(skill.source.href, skill.skill).toMatch(PUBLIC_REPOSITORY);
    }
  });

  it("leads from the platform sections only to pages of this site that resolve (none does now: their pages are gone)", () => {
    const follows = PLATFORM_PAGES.flatMap((page) => page.sections.flatMap((section) => section.follow ?? []));
    expect(follows).toEqual([]);
    for (const item of follows) expectInternalLinkResolves(item.href);
  });
});
