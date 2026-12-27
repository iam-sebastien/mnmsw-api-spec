import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicApplication } from "@/api/status";
import { EVIDENCE } from "@/content/evidence";

const env = vi.hoisted(() => ({ webgl: true }));
vi.mock("@/hooks/useMotion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useMotion")>()),
  useReducedMotion: () => false,
  webglAvailable: () => env.webgl,
  slowConnection: () => false,
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: () => true }));
vi.mock("@/objects/stage", () => ({ mountStage: () => () => undefined }));
vi.mock("@/morph/MorphScene", () => ({ default: () => null }));

import { NightHome } from "./NightHome";

const app: PublicApplication = { name: "alpha", project: "platform", namespace: "alpha", sync: "Synced", health: "Healthy", auto: true };
const STATUS = {
  status: "healthy" as const, applications: [app], stale: false, loading: false, checked_at: "2026-12-27T00:00:00Z",
} as unknown as Parameters<typeof NightHome>[0]["status"];

const section = () => screen.getByRole("region", { name: "Six pages, each a click from its source" });

beforeEach(() => {
  env.webgl = true;
});

describe("the ledger with its small objects", () => {
  it("gives each of the six rows one canvas, as decoration, and the interview row none", async () => {
    render(<NightHome status={STATUS} />);
    await act(async () => { await Promise.resolve(); });

    const canvases = section().querySelectorAll("canvas");
    expect(canvases).toHaveLength(EVIDENCE.length);
    for (const canvas of canvases) {
      expect(canvas).toHaveAttribute("aria-hidden", "true");
      expect(canvas.closest("a")).not.toBeNull();
    }
    expect(within(section()).getByRole("link", { name: /^Interview Q&A/ }).querySelector("canvas")).toBeNull();
    expect([...canvases].map((canvas) => canvas.dataset.object)).toEqual(["wheel", "stopwatch", "gate", "towers", "cluster", "drums"]);
  });

  it("leaves what a link reads unchanged: the objects add no words and no stops", async () => {
    render(<NightHome status={STATUS} />);
    await act(async () => { await Promise.resolve(); });

    const links = within(within(section()).getAllByRole("list")[0]!).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Kubernetes7 nodes3 control planes, 4 workers→",
      "CI/CD & GitOps1 hour 46 minutesFrom merge to a scanned staging→",
      "DevSecOps2 of 4 refusedFour requests sent to the real cluster→",
      "Observability3 signalsPrometheus, Loki, Tempo→",
      "The cluster, liveLiveEvery application, drawn in 3D from the status feed→",
      "A restore drill11 objects in 16 sA Velero backup, restored beside the original→",
    ]);
    expect(section().querySelectorAll("a canvas[tabindex], button, [role='button']")).toHaveLength(0);
  });

  it("marks both lists so the stylesheet gives the object its column", async () => {
    render(<NightHome status={STATUS} />);
    await act(async () => { await Promise.resolve(); });
    expect(section().querySelectorAll("ul[data-objects]")).toHaveLength(2);
  });

  it("has no canvas and no marker where the browser cannot draw, and the rows read the same", () => {
    env.webgl = false;
    render(<NightHome status={STATUS} />);
    expect(section().querySelectorAll("canvas")).toHaveLength(0);
    expect(section().querySelectorAll("[data-objects]")).toHaveLength(0);
    expect(within(section()).getAllByRole("link")).toHaveLength(EVIDENCE.length + 1);
  });
});
