import { describe, expect, it } from "vitest";
import { SKILLS, SUMMARY } from "./hiring";
import { PLATFORM_PAGES } from "./platform";
import { RUN_PATH, RUN_SECTIONS, RUN_STEPS } from "./run";
import { ADMISSION_PATH, ADMISSION_REQUESTS, ADMISSION_SECTIONS } from "./admission";
import { DRILL_PATH, DRILL_SECTIONS, DRILL_STEPS } from "./drill";
import { INVENTORY_PATH, INVENTORY_SECTIONS } from "./inventory";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;
/* Every page the site serves and links to. */
const ROUTES = ["/architecture", "/live", "/about", "/environment", "/kubernetes", "/ci-cd", "/devsecops", "/observability"];
const PAGES = new Set<string>(["/", ...ROUTES, RUN_PATH, ADMISSION_PATH, INVENTORY_PATH, DRILL_PATH]);

/** An internal link must reach a page this site serves, and its anchor an element that page renders. */
function expectInternalLinkResolves(href: string) {
  const [path, anchor] = href.split("#");
  expect(PAGES, href).toContain(path);
  if (!anchor) return;
  if (path === RUN_PATH) expect([...RUN_SECTIONS, ...RUN_STEPS.map((step) => step.id)], href).toContain(anchor);
  else if (path === ADMISSION_PATH) {
    expect([...ADMISSION_SECTIONS, ...ADMISSION_REQUESTS.map((request) => request.id)], href).toContain(anchor);
  }
  else if (path === INVENTORY_PATH) expect(INVENTORY_SECTIONS as readonly string[], href).toContain(anchor);
  else if (path === DRILL_PATH) expect([...DRILL_SECTIONS, ...DRILL_STEPS.map((step) => step.id)], href).toContain(anchor);
  else throw new Error(`no anchors are known on ${path}`);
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
    expect(SKILLS.filter((skill) => skill.page).length).toBeGreaterThanOrEqual(8);
  });

  it("leads from the platform pages to pages of this site that resolve", () => {
    const follows = PLATFORM_PAGES.flatMap((page) => page.sections.flatMap((section) => section.follow ?? []));
    expect(follows.map((item) => item.href)).toEqual(expect.arrayContaining([RUN_PATH, ADMISSION_PATH, INVENTORY_PATH, DRILL_PATH]));
    for (const item of follows) expectInternalLinkResolves(item.href);
  });
});
