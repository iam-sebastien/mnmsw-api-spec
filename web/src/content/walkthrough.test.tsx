import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import mainPy from "../../../app/main.py?raw";
import { App } from "@/App";
import { EvidenceMenu } from "@/components/EvidenceMenu";
import { SERVICE_CARDS } from "./architecture";
import { STEPS, WALKTHROUGH_IMAGES, WALKTHROUGH_PATH, walkthroughReady, walkthroughSteps } from "./walkthrough";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("the walkthrough manifest", () => {
  it("plans one screen each for Argo CD, Jenkins and Grafana, under distinct file names", () => {
    expect(STEPS.map((step) => step.service)).toEqual(["argocd", "jenkins", "grafana"]);
    expect(new Set(STEPS.map((step) => step.file)).size).toBe(STEPS.length);
    for (const step of STEPS) expect(SERVICE_CARDS.map((card) => card.id), step.service).toContain(step.service);
  });

  it("shows a step only when its image exists, in the planned order, and ignores any other file", () => {
    expect(walkthroughSteps({})).toEqual([]);
    expect(walkthroughReady({})).toBe(false);

    const steps = walkthroughSteps({ "grafana-dashboard": "/g.webp", "argocd-applications": "/a.webp", "something-else": "/x.webp" });

    expect(steps.map((step) => [step.service, step.src, step.name])).toEqual([
      ["argocd", "/a.webp", "Argo CD"],
      ["grafana", "/g.webp", "Grafana"],
    ]);
    expect(steps[0]?.sees).toBe(SERVICE_CARDS[0].sees);
    expect(walkthroughReady({ "jenkins-pipeline": "/j.webp" })).toBe(true);
  });

  it("holds each shown screenshot to a caption, alt text and a real date, and to a route the server serves", () => {
    // Today there are no screenshots, so this passes by having nothing to check. The day an image is added, it fails until
    // that step's text is filled in and "/walkthrough" is in _SPA_ROUTES (app/main.py): the page cannot go live half-done.
    const shown = walkthroughSteps();
    for (const step of shown) {
      expect(step.caption.trim(), `${step.file} caption`).not.toBe("");
      expect(step.alt.trim(), `${step.file} alt text`).not.toBe("");
      expect(step.alt.trim(), `${step.file} alt text says more than the name`).not.toBe(step.name);
      expect(step.taken, `${step.file} date`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isFinite(Date.parse(step.taken)), `${step.file} date is real`).toBe(true);
    }
    if (walkthroughReady()) {
      const block = /_SPA_ROUTES = \(([\s\S]*?)\n\)/.exec(mainPy)?.[1] ?? "";
      expect(block, "the server must serve /walkthrough").toContain(`"${WALKTHROUGH_PATH}"`);
    }
    expect(Object.keys(WALKTHROUGH_IMAGES).every((name) => STEPS.some((step) => step.file === name)), "an image no step uses").toBe(true);
  });
});

describe("while there are no screenshots", () => {
  it("has no page: the address is not found", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", WALKTHROUGH_PATH);
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("This route is not part of the lab.");
  });

  it("is not in the Evidence menu", () => {
    render(<EvidenceMenu activePath="/" compact={false} variant="site" />);
    fireEvent.click(screen.getByRole("button", { name: "Evidence" }));

    expect(screen.getAllByRole("link")).toHaveLength(6);
    expect(screen.queryByRole("link", { name: "Inside the consoles" })).toBeNull();
  });
});
