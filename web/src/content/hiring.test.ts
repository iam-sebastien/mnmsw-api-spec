import { describe, expect, it } from "vitest";
import { NAVIGATION } from "../App";
import { SKILLS, SUMMARY, TOURS } from "./hiring";
import { JOURNAL_ENTRIES } from "./journal";
import { PLATFORM_PAGES } from "./platform";
import { DECISIONS, RECORD_SOURCES } from "./record";
import { RUN_PATH, RUN_SECTIONS, RUN_STEPS } from "./run";
import { ADMISSION_PATH, ADMISSION_REQUESTS, ADMISSION_SECTIONS } from "./admission";
import { DRILL_PATH, DRILL_SECTIONS, DRILL_STEPS } from "./drill";
import { INVENTORY_PATH, INVENTORY_SECTIONS } from "./inventory";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;
const PAGES = new Set<string>(["/", ...NAVIGATION.map(([href]) => href), RUN_PATH, ADMISSION_PATH, INVENTORY_PATH, DRILL_PATH]);
const DECISIONS_SECTIONS = ["decisions", "smaller-calls", "limits", "next"];
const ABOUT_SECTIONS = ["summary", "skills", "tours"];

/** An internal link must reach a page this site serves, and its anchor an element that page renders. */
function expectInternalLinkResolves(href: string) {
  if (href.startsWith("#")) {
    expect(ABOUT_SECTIONS, href).toContain(href.slice(1));
    return;
  }
  const [path, anchor] = href.split("#");
  expect(PAGES, href).toContain(path);
  if (!anchor) return;
  if (path === "/decisions") expect([...DECISIONS_SECTIONS, ...DECISIONS.map((decision) => decision.id)], href).toContain(anchor);
  else if (path === "/journal") expect(JOURNAL_ENTRIES.map((entry) => entry.slug), href).toContain(anchor);
  else if (path === RUN_PATH) expect([...RUN_SECTIONS, ...RUN_STEPS.map((step) => step.id)], href).toContain(anchor);
  else if (path === ADMISSION_PATH) {
    expect([...ADMISSION_SECTIONS, ...ADMISSION_REQUESTS.map((request) => request.id)], href).toContain(anchor);
  }
  else if (path === INVENTORY_PATH) expect(INVENTORY_SECTIONS as readonly string[], href).toContain(anchor);
  else if (path === DRILL_PATH) expect([...DRILL_SECTIONS, ...DRILL_STEPS.map((step) => step.id)], href).toContain(anchor);
  else throw new Error(`no anchors are known on ${path}`);
}

function expectLinkResolves(href: string) {
  if (href.startsWith("https://")) expect(href).toMatch(PUBLIC_REPOSITORY);
  else expectInternalLinkResolves(href);
}

describe("hiring content", () => {
  it("keeps the summary short enough to read in thirty seconds", () => {
    expect(SUMMARY.length).toBeLessThanOrEqual(4);
    expect(SUMMARY.join(" ").split(/\s+/).length).toBeLessThan(160);
  });

  it("maps every skill to a page on this site and to files in the public repositories", () => {
    expect(SKILLS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(SKILLS.map((skill) => skill.skill)).size).toBe(SKILLS.length);
    for (const skill of SKILLS) {
      expectInternalLinkResolves(skill.page.href);
      expect(skill.source.href, skill.skill).toMatch(PUBLIC_REPOSITORY);
    }
  });

  it("offers a 2, 10 and 30 minute tour whose stops all resolve", () => {
    expect(TOURS.map((tour) => tour.minutes)).toEqual([2, 10, 30]);
    for (const tour of TOURS) {
      expect(tour.stops.length, `${tour.minutes} minutes`).toBeGreaterThanOrEqual(3);
      for (const stop of tour.stops) expectLinkResolves(stop.href);
    }
  });

  it("gives every decision a unique anchor, its cost, and a source in the public repositories", () => {
    expect(DECISIONS).toHaveLength(8);
    expect(new Set(DECISIONS.map((decision) => decision.id)).size).toBe(DECISIONS.length);
    for (const decision of DECISIONS) {
      expect(decision.id).toMatch(/^[a-z][a-z-]+$/);
      expect(DECISIONS_SECTIONS).not.toContain(decision.id);
      expect(decision.cost.length, decision.id).toBeGreaterThan(20);
      expect(decision.evidence.length, decision.id).toBeGreaterThan(0);
      for (const item of decision.evidence) expect(item.href, decision.id).toMatch(PUBLIC_REPOSITORY);
    }
    for (const source of RECORD_SOURCES) expect(source.href).toMatch(PUBLIC_REPOSITORY);
  });

  it("leads from the platform pages to pages of this site that resolve", () => {
    const follows = PLATFORM_PAGES.flatMap((page) => page.sections.flatMap((section) => section.follow ?? []));
    expect(follows.map((item) => item.href)).toEqual(expect.arrayContaining([RUN_PATH, ADMISSION_PATH, INVENTORY_PATH, DRILL_PATH]));
    for (const item of follows) expectInternalLinkResolves(item.href);
  });

  it("publishes the incident write-ups as journal entries tagged Incident", () => {
    const incidents = JOURNAL_ENTRIES.filter((entry) => entry.tags.includes("Incident"));
    expect(incidents.length).toBeGreaterThanOrEqual(5);
    for (const entry of incidents) {
      expect(entry.body, entry.slug).toMatch(/\*\*Lesson\.\*\*/);
    }
  });
});
