import { describe, expect, it } from "vitest";
import type { PublicApplication } from "@/api/status";
import { layoutCluster, TONE_COLOUR } from "@/components/live/clusterLayout";
import { buildModel, hexToRgb, KIND, NODE_RADIUS } from "./morphGeometry";

const app = (name: string, project: string, health: PublicApplication["health"] = "Healthy", sync: PublicApplication["sync"] = "Synced"): PublicApplication => ({
  name,
  project,
  namespace: name,
  sync,
  health,
  auto: true,
});

const APPS = [
  app("alpha", "platform"), app("bravo", "platform"), app("charlie", "platform", "Progressing"),
  app("delta", "delivery"), app("echo", "delivery", "Degraded"),
  app("foxtrot", "security"),
];

const count = (kinds: Float32Array, kind: number) => kinds.reduce((sum, value) => sum + (value === kind ? 1 : 0), 0);

describe("colours", () => {
  it("reads a hex colour into three numbers in 0..1", () => {
    const [r, g, b] = hexToRgb("#d6bd91");
    expect(r).toBeCloseTo(214 / 255);
    expect(g).toBeCloseTo(189 / 255);
    expect(b).toBeCloseTo(145 / 255);
  });
});

describe("the wire model", () => {
  const layout = layoutCluster(APPS);
  const model = buildModel(layout);

  it("is whole line segments, with a kind and three numbers for every vertex", () => {
    expect(model.positions.length).toBe(model.kinds.length * 3);
    expect(model.kinds.length % 2).toBe(0);
  });

  it("draws every application's mesh, a ring set for each project, and a line from each application to its project", () => {
    const nodeVertices = count(model.kinds, KIND.node);
    expect(nodeVertices).toBeGreaterThan(0);
    expect(nodeVertices % APPS.length).toBe(0);
    expect(count(model.kinds, KIND.shell)).toBe(3 * 3 * 48 * 2);
    expect(count(model.kinds, KIND.link)).toBe(APPS.length * 2);
    expect(model.shells.map((shell) => shell.project).sort()).toEqual(["delivery", "platform", "security"]);
  });

  it("stands one dot at each application, in the order of the layout", () => {
    expect(model.centres.length).toBe(APPS.length * 3);
    layout.points.forEach((point, i) => {
      expect([...model.centres.slice(i * 3, i * 3 + 3)]).toEqual(point.position.map((value) => Math.fround(value)));
    });
  });

  it("colours each application by its health, as the live view does", () => {
    layout.points.forEach((point, i) => {
      const wanted = point.health === "Healthy" ? TONE_COLOUR.good : point.health === "Progressing" ? TONE_COLOUR.warn : TONE_COLOUR.bad;
      const [r, g, b] = hexToRgb(wanted);
      expect(model.tones[i * 3]).toBeCloseTo(r);
      expect(model.tones[i * 3 + 1]).toBeCloseTo(g);
      expect(model.tones[i * 3 + 2]).toBeCloseTo(b);
    });
  });

  it("puts every application inside its project's ring set", () => {
    for (const point of layout.points) {
      const shell = model.shells.find((entry) => entry.project === point.project)!;
      const reach = Math.hypot(point.position[0] - shell.centre[0], point.position[1] - shell.centre[1], point.position[2] - shell.centre[2]);
      expect(reach + NODE_RADIUS).toBeLessThanOrEqual(shell.radius + 1e-6);
    }
  });

  it("measures the sweep's span over everything drawn, so the front starts and ends clear of it", () => {
    for (let i = 0; i < model.positions.length; i += 3) {
      const x = model.positions[i]!;
      expect(x).toBeGreaterThanOrEqual(model.span.min - 1e-4);
      expect(x).toBeLessThanOrEqual(model.span.max + 1e-4);
    }
    expect(model.reach.y).toBeGreaterThan(0);
    expect(model.reach.z).toBeGreaterThan(0);
  });

  it("is the same every time it is built from the same applications", () => {
    const again = buildModel(layoutCluster(APPS));
    expect([...again.positions]).toEqual([...model.positions]);
    expect(again.span).toEqual(model.span);
  });

  it("copes with one application in one project, and with none", () => {
    const one = buildModel(layoutCluster([app("solo", "only")]));
    expect(one.shells).toHaveLength(1);
    expect(one.shells[0]!.radius).toBeGreaterThanOrEqual(0.5);
    expect(count(one.kinds, KIND.link)).toBe(2);

    const none = buildModel(layoutCluster([]));
    expect(none.positions).toHaveLength(0);
    expect(none.span.min).toBeLessThan(none.span.max);
  });
});
