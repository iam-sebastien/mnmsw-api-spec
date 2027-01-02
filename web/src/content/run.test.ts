import { describe, expect, it } from "vitest";
import {
  DIGEST_CHANGES, PRODUCTION_PATH, RUN_CHANGES, RUN_COMMIT, RUN_DIGEST, RUN_FACTS, RUN_SECTIONS, RUN_SOURCES, RUN_STEPS,
  RUN_VERSION,
} from "./run";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;

describe("the pipeline run", () => {
  it("tells the steps in the order they happened, each with evidence in the public repositories", () => {
    const times = RUN_STEPS.flatMap((step) => (step.at ? [Date.parse(step.at)] : []));
    expect(times.every((time) => Number.isFinite(time))).toBe(true);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    for (const step of RUN_STEPS) {
      expect(step.evidence.length, step.id).toBeGreaterThan(0);
      for (const item of step.evidence) expect(item.href, step.id).toMatch(PUBLIC_REPOSITORY);
    }
  });

  it("shows each exact time as the minute it happened, in UTC", () => {
    for (const step of RUN_STEPS.filter((item) => item.at)) {
      expect(step.at, step.id).toMatch(/Z$/);
      expect(step.time, step.id).toBe(step.at?.slice(11, 16));
    }
  });

  it("gives every step an anchor of its own that no section uses", () => {
    const ids = RUN_STEPS.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z][a-z-]+$/);
      expect(RUN_SECTIONS as readonly string[]).not.toContain(id);
    }
  });

  it("names one build: the commit, version and digest agree everywhere", () => {
    expect(RUN_VERSION).toBe(`0.1.0-${RUN_COMMIT.slice(0, 12)}-24`);
    expect(RUN_DIGEST).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(RUN_FACTS.find((fact) => fact.label === "Commit")?.href).toContain(RUN_COMMIT);
    for (const change of DIGEST_CHANGES) {
      expect(change.after, change.environment).toBe(`digest: ${RUN_DIGEST} # ${RUN_VERSION}`);
      expect(change.before, change.environment).not.toContain(RUN_DIGEST);
    }
    expect(DIGEST_CHANGES.map((change) => change.environment)).toEqual(["dev", "staging"]);
  });

  it("leads from production to the cluster refusing this image there", () => {
    expect(PRODUCTION_PATH.follow.href).toBe("/devsecops/admission#production-without-qa");
  });

  it("marks the refused rollout and links everything else to the public repositories", () => {
    expect(RUN_STEPS.filter((step) => step.refused).map((step) => step.id)).toEqual(["refused"]);
    const links = [
      ...DIGEST_CHANGES.map((change) => change.pullRequest.href),
      ...PRODUCTION_PATH.evidence.map((item) => item.href),
      ...RUN_CHANGES.flatMap((change) => change.evidence.map((item) => item.href)),
      ...RUN_SOURCES.map((item) => item.href),
      ...RUN_FACTS.flatMap((fact) => (fact.href ? [fact.href] : [])),
    ];
    for (const href of links) expect(href).toMatch(PUBLIC_REPOSITORY);
  });
});
