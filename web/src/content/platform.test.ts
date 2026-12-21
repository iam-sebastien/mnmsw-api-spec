import { describe, expect, it } from "vitest";
import { PLATFORM_PAGES, VERIFIED_ON, platformPage } from "./platform";
import { JOURNAL_ENTRIES } from "./journal";
import { ACCESS, PILLARS, PIPELINE_STAGES, PROMOTION_STEPS } from "./home";
import { LAYERS } from "./layers";
import { SKILLS, SUMMARY, TOURS } from "./hiring";
import { DECISIONS, NEXT_STEPS, NOT_THIS, SMALL_DECISIONS } from "./record";
import { DIGEST_CHANGES, PRODUCTION_PATH, RUN_CHANGES, RUN_FACTS, RUN_STEPS, RUN_TIMING } from "./run";
import { ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_REQUESTS } from "./admission";
import { BACKUP_MANIFEST, COMPARISONS, DRILL_LIMITS, DRILL_STEPS, LEFT_OUT, LESSONS, RESTORE_MANIFEST } from "./drill";
import { INVENTORY_LIMITS, INVENTORY_NOTES, PROJECTS, READING } from "./inventory";
import { CASE_STUDIES } from "./caseStudies";
import { EXPLORE_STOPS } from "./explore";
import { PORTFOLIO_PROFILE } from "./profile";

// What must never appear on a public page: internal names and addresses, node names, tailnet hosts.
const FORBIDDEN = [
  /\.lab\.internal/i,
  /\.ts\.net/i,
  /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/,
  /\bk8s-(cp|w)\d/i,
  /\.svc(\.cluster\.local)?\b/i,
];

function publicText(): string[] {
  const pages = PLATFORM_PAGES.flatMap((page) => [
    page.title, page.lede, ...page.facts.flatMap((fact) => [fact.label, fact.value]),
    ...page.sections.flatMap((section) => [
      section.title, section.body, section.scope ?? "", section.follow?.label ?? "", ...section.evidence.map((item) => item.href),
    ]),
  ]);
  const journal = JOURNAL_ENTRIES.flatMap((entry) => [entry.title, entry.summary, entry.body]);
  const layers = LAYERS.flatMap((layer) => [
    layer.name, layer.title, layer.line, layer.page.label, layer.source.label, layer.source.href,
    ...layer.facts.flatMap((fact) => [fact.label, fact.value]),
  ]);
  const home = [
    ...PIPELINE_STAGES.flatMap((stage) => [stage.title, stage.body, stage.leaves, ...stage.tools]),
    ...PROMOTION_STEPS.flatMap((step) => [step.title, step.body, step.gate, ...step.panel]),
    ...Object.values(PILLARS), ...ACCESS.public, ...ACCESS.private,
  ];
  const hiring = [
    ...SUMMARY,
    ...SKILLS.flatMap((skill) => [skill.skill, skill.shown, skill.page.label, skill.source.label, skill.source.href]),
    ...TOURS.flatMap((tour) => [tour.reader, ...tour.stops.flatMap((stop) => [stop.label, stop.href])]),
  ];
  const record = [
    ...DECISIONS.flatMap((decision) => [
      decision.title, decision.chose, decision.insteadOf, decision.why, decision.cost, decision.elsewhere ?? "",
      ...decision.evidence.map((item) => item.href),
    ]),
    ...SMALL_DECISIONS.flatMap((item) => [item.decision, item.reason]),
    ...[...NOT_THIS, ...NEXT_STEPS].flatMap((item) => [item.title, item.body]),
  ];
  const run = [
    ...RUN_FACTS.flatMap((fact) => [fact.label, fact.value]),
    ...RUN_STEPS.flatMap((step) => [step.title, step.body, step.outcome ?? "", ...step.evidence.map((item) => item.label)]),
    ...DIGEST_CHANGES.flatMap((change) => [change.before, change.after]),
    ...RUN_TIMING.flatMap((item) => [item.span, item.took]),
    PRODUCTION_PATH.body, PRODUCTION_PATH.follow.label,
    ...RUN_CHANGES.flatMap((change) => [change.title, change.body]),
  ];
  const admission = [
    ...ADMISSION_REQUESTS.flatMap((request) => [request.title, request.decidedBy, request.why, ...request.sent, ...request.answer]),
    ...ADMISSION_LAYERS.flatMap((layer) => [layer.check, layer.scope]),
    ...ADMISSION_LIMITS.flatMap((limit) => [limit.title, limit.body]),
  ];
  const inventory = [
    ...Object.values(PROJECTS).flatMap((project) => [project.title, project.body]),
    ...INVENTORY_NOTES.map((note) => note.text),
    ...READING.flatMap((item) => [item.term, item.body]),
    ...INVENTORY_LIMITS.flatMap((limit) => [limit.title, limit.body]),
  ];
  const drill = [
    ...DRILL_STEPS.flatMap((step) => [step.title, step.body]),
    ...COMPARISONS.flatMap((item) => [item.object, item.detail]),
    ...LEFT_OUT.flatMap((item) => [item.what, item.why]),
    ...[...LESSONS, ...DRILL_LIMITS].flatMap((item) => [item.title, item.body]),
    BACKUP_MANIFEST, RESTORE_MANIFEST,
  ];
  const portfolio = [
    ...Object.values(PORTFOLIO_PROFILE),
    ...CASE_STUDIES.flatMap((study) => Object.values(study).flat()),
    ...EXPLORE_STOPS.flatMap((stop) => Object.values(stop).flat()),
  ];
  return [...pages, ...journal, ...layers, ...home, ...hiring, ...record, ...run, ...admission, ...inventory, ...drill, ...portfolio];
}

describe("platform page content", () => {
  it("covers the four platform pages, each with facts and sourced sections", () => {
    expect(PLATFORM_PAGES.map((page) => page.path)).toEqual(["/kubernetes", "/ci-cd", "/devsecops", "/observability"]);
    for (const page of PLATFORM_PAGES) {
      expect(page.facts.length, page.path).toBeGreaterThan(0);
      expect(page.sections.length, page.path).toBeGreaterThan(2);
      for (const section of page.sections) expect(section.evidence.length, section.title).toBeGreaterThan(0);
    }
  });

  it("links evidence only to the public repositories", () => {
    for (const page of PLATFORM_PAGES) {
      for (const section of page.sections) {
        for (const item of section.evidence) {
          expect(item.href, `${page.path}: ${section.title}`).toMatch(/^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//);
        }
      }
    }
  });

  it("publishes no internal hostnames, addresses or node names", () => {
    for (const text of publicText()) {
      for (const pattern of FORBIDDEN) expect(text).not.toMatch(pattern);
    }
  });

  it("gives every home-page layer three facts, a platform page and a source in the public repositories", () => {
    expect(LAYERS.map((layer) => layer.id)).toEqual(["foundation", "traffic", "delivery", "security", "data", "signals"]);
    const pages = PLATFORM_PAGES.map((page) => page.path);
    for (const layer of LAYERS) {
      expect(layer.facts, layer.id).toHaveLength(3);
      expect(pages, layer.id).toContain(layer.page.href);
      expect(layer.source.href, layer.id).toMatch(/^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//);
    }
    expect(Object.keys(PILLARS)).toEqual(pages);
  });

  it("dates its verification", () => {
    expect(VERIFIED_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("finds a page by path and nothing for other paths", () => {
    expect(platformPage("/ci-cd")?.navLabel).toBe("CI/CD & GitOps");
    expect(platformPage("/about")).toBeUndefined();
  });
});
