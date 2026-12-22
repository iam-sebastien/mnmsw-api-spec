import { describe, expect, it } from "vitest";
import { AT, DESKTOP_VIEW, FLOWS, SCENE_LABELS, labelBox, stepMoves, visibleLabels } from "@/components/tour/layout";
import { TOUR_STEPS, tourStepIndex } from "./tour";

const PRIVATE = /(?:\d{1,3}\.){3}\d{1,3}|\.svc\b|\.ts\.net|lab\.internal|\.local\b|k8s-(?:cp|wrk)\d+|\/Users\//i;

describe("architecture tour content", () => {
  it("gives every step words for the picture, facts and public evidence", () => {
    expect(TOUR_STEPS.map((step) => step.id)).toEqual(
      ["machine", "cluster", "request", "change", "promotion", "guard-rails", "access", "signals", "backups", "whole"]);
    for (const step of TOUR_STEPS) {
      expect(step.body.length).toBeGreaterThan(0);
      expect(step.changes.length).toBeGreaterThan(0);
      expect(step.facts.length).toBeGreaterThan(0);
      expect(step.alt.length).toBeGreaterThan(40);
      expect(step.follow.href).toMatch(/^\/[a-z]/);
      for (const item of step.evidence) expect(item.href).toMatch(/^https:\/\/github\.com\/iam-sebastien\/mnmsw-(?:k8s|api-spec)\//);
    }
  });

  it("matches the node counts the rest of the site publishes", () => {
    const facts = Object.fromEntries(TOUR_STEPS.flatMap((step) => step.facts.map((fact) => [fact.label, fact.value])));
    expect(facts["Virtual machines"]).toBe("7");
    expect(facts["Control plane"]).toBe("3 nodes");
    expect(facts.Workers).toBe("4 nodes");
  });

  it("keeps hosts, addresses and node names out of the words and the picture", () => {
    const words = TOUR_STEPS.flatMap((step) => [step.title, step.alt, ...step.body, ...step.changes,
      ...step.facts.flatMap((fact) => [fact.label, fact.value]), ...step.evidence.map((item) => item.label)]);
    for (const text of [...words, ...SCENE_LABELS.map((label) => label.text)]) expect(text).not.toMatch(PRIVATE);
  });

  it("labels each step's picture without repeats, and each step adds at least one label", () => {
    TOUR_STEPS.forEach((_, index) => {
      const ids = visibleLabels(index).map((label) => label.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(visibleLabels(index).some((label) => label.from === index)).toBe(true);
    });
  });

  it("keeps the picture's step numbers in line with the steps", () => {
    const fromLayout = Object.keys(AT).map((key) => key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()));
    expect(fromLayout).toEqual(TOUR_STEPS.map((step) => step.id));
    expect(Object.values(AT)).toEqual(TOUR_STEPS.map((_, index) => index));
  });

  it("fits every label inside the wide picture without two of a step overlapping", () => {
    TOUR_STEPS.forEach((_, index) => {
      const boxes = visibleLabels(index).map(labelBox);
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(DESKTOP_VIEW.x);
        expect(box.left + box.width).toBeLessThanOrEqual(DESKTOP_VIEW.x + DESKTOP_VIEW.width);
        expect(box.top).toBeGreaterThanOrEqual(DESKTOP_VIEW.y);
        expect(box.top + box.height).toBeLessThanOrEqual(DESKTOP_VIEW.y + DESKTOP_VIEW.height);
      }
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        const apart = a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top;
        expect(apart).toBe(true);
      }));
    });
  });

  it("moves something only on the steps that introduce it", () => {
    expect(TOUR_STEPS.map((_, index) => stepMoves(index))).toEqual([false, false, true, true, true, false, true, true, true, false]);
    for (const flow of FLOWS) expect(flow.routes.every((route) => route.length >= 2)).toBe(true);
  });

  it("falls back to the first step for an unknown or missing step in the address", () => {
    expect(tourStepIndex("cluster")).toBe(1);
    expect(tourStepIndex("nope")).toBe(0);
    expect(tourStepIndex(null)).toBe(0);
  });
});
