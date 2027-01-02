import { describe, expect, it } from "vitest";
import { RUN_DIGEST, RUN_SOURCES, RUN_STEPS } from "./run";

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

  it("gives every step an id of its own", () => {
    const ids = RUN_STEPS.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z-]+$/);
  });

  it("names one build: the digest is a sha256 and the steps say which version it is", () => {
    expect(RUN_DIGEST).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(RUN_STEPS.map((step) => step.outcome ?? "").join(" ")).toMatch(/0\.1\.0-[0-9a-f]{12}-24/);
  });

  it("marks the refused rollout and links everything to the public repositories", () => {
    expect(RUN_STEPS.filter((step) => step.refused).map((step) => step.id)).toEqual(["refused"]);
    const links = [
      ...RUN_SOURCES.map((item) => item.href),
      ...RUN_STEPS.flatMap((step) => step.evidence.map((item) => item.href)),
    ];
    for (const href of links) expect(href).toMatch(PUBLIC_REPOSITORY);
  });
});
