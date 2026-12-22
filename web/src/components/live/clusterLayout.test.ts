import { describe, expect, it } from "vitest";
import type { PublicApplication } from "@/api/status";
import { layoutCluster, summarise, toneOf, unit } from "./clusterLayout";

const app = (name: string, project: string | null, sync: PublicApplication["sync"] = "Synced", health: PublicApplication["health"] = "Healthy"): PublicApplication => ({
  name, project, namespace: "x", sync, health, auto: true,
});

describe("cluster layout", () => {
  const apps = [app("b", "platform"), app("a", "platform"), app("c", "apps"), app("d", null, "OutOfSync", "Degraded")];

  it("gives every application one point, grouped by project, largest group first", () => {
    const { points, groups } = layoutCluster(apps);
    expect(points).toHaveLength(4);
    expect(groups.map((g) => g.project)).toEqual(["platform", "apps", "other"]);
    expect(groups[0]?.members.map((i) => points[i]?.name)).toEqual(["a", "b"]);
  });

  it("is stable: the same list lays out the same way, in any input order", () => {
    const first = layoutCluster(apps).points.map((p) => [p.name, p.position]);
    const second = layoutCluster([...apps].reverse()).points.map((p) => [p.name, p.position]);
    expect(second.sort()).toEqual(first.sort());
  });

  it("never stacks two points in one place", () => {
    const many = Array.from({ length: 40 }, (_, i) => app(`app-${i}`, i % 3 === 0 ? "a" : "b"));
    const seen = new Set(layoutCluster(many).points.map((p) => p.position.map((n) => n.toFixed(3)).join()));
    expect(seen.size).toBe(40);
  });

  it("handles an empty list and a single project", () => {
    expect(layoutCluster([]).points).toEqual([]);
    expect(layoutCluster([app("only", "p")]).points[0]?.position).toEqual([0, 0, 0]);
  });

  it("maps health to a tone and counts what needs attention", () => {
    expect(["Healthy", "Progressing", "Degraded", "Missing", "Suspended", "Unknown"].map((h) => toneOf(h as never)))
      .toEqual(["good", "warn", "bad", "bad", "idle", "idle"]);
    expect(summarise(apps)).toEqual({ total: 4, healthy: 3, synced: 3, attention: 1 });
    expect(unit("x")).toBeGreaterThanOrEqual(0);
    expect(unit("x")).toBeLessThan(1);
  });
});
