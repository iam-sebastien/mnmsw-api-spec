import { describe, expect, it } from "vitest";
import { PLATFORM_PAGES, VERIFIED_ON } from "./platform";
import { SKILLS, SUMMARY } from "./hiring";
import { RUN_STEPS, RUN_TIMING } from "./run";
import { ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_REQUESTS } from "./admission";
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
  const hiring = [
    ...SUMMARY,
    ...SKILLS.flatMap((skill) => [skill.skill, skill.shown, skill.page?.label ?? "", skill.source.label, skill.source.href]),
  ];
  const run = [
    ...RUN_STEPS.flatMap((step) => [step.title, step.body, step.outcome ?? "", ...step.evidence.map((item) => item.label)]),
    ...RUN_TIMING.flatMap((item) => [item.span, item.took]),
  ];
  const admission = [
    ...ADMISSION_REQUESTS.flatMap((request) => [request.title, request.decidedBy, request.why, ...request.sent, ...request.answer]),
    ...ADMISSION_LAYERS.flatMap((layer) => [layer.check, layer.scope]),
    ...ADMISSION_LIMITS.flatMap((limit) => [limit.title, limit.body]),
  ];
  const portfolio = [...Object.values(PORTFOLIO_PROFILE)];
  return [...pages, ...hiring, ...run, ...admission, ...portfolio];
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

  it("dates its verification", () => {
    expect(VERIFIED_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
