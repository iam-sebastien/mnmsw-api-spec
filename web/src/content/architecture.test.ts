import { describe, expect, it } from "vitest";
import { EDGES, FLOWS, LANES, NODES, SERVICE_CARDS } from "./architecture";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;
const FORBIDDEN = [/\.lab\.internal/i, /lab\.internal/i, /\.ts\.net/i, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/, /\bk8s-(cp|w)\d/i, /\.svc(\.cluster\.local)?\b/i];
const ROUTES = new Set(["/environment"]);

describe("architecture map content", () => {
  it("gives every box a unique id, a lane that exists and a source in the public repositories", () => {
    expect(new Set(NODES.map((node) => node.id)).size).toBe(NODES.length);
    const lanes = new Set(LANES.map((lane) => lane.id));
    for (const node of NODES) {
      expect(lanes, node.id).toContain(node.lane);
      expect(node.evidence.length, node.id).toBeGreaterThan(0);
      for (const item of node.evidence) expect(item.href, node.id).toMatch(PUBLIC_REPOSITORY);
      if (node.follow) expect(ROUTES, node.id).toContain(node.follow.href);
    }
    for (const lane of LANES) expect(NODES.some((node) => node.lane === lane.id), lane.id).toBe(true);
  });

  it("draws every line between boxes that exist, once", () => {
    const ids = new Set(NODES.map((node) => node.id));
    expect(new Set(EDGES.map((edge) => edge.id)).size).toBe(EDGES.length);
    expect(new Set(EDGES.map((edge) => `${edge.from}>${edge.to}`)).size).toBe(EDGES.length);
    for (const edge of EDGES) {
      expect(ids, edge.id).toContain(edge.from);
      expect(ids, edge.id).toContain(edge.to);
      expect(edge.from, edge.id).not.toBe(edge.to);
      expect(edge.label.split(/\s+/).length, edge.id).toBeLessThanOrEqual(5);
    }
  });

  it("builds each flow only from lines that exist", () => {
    const edges = new Set(EDGES.map((edge) => edge.id));
    expect(FLOWS.map((flow) => flow.id)).toEqual(["delivery", "access", "signals", "recovery"]);
    for (const flow of FLOWS) {
      expect(flow.edges.length, flow.id).toBeGreaterThan(1);
      for (const id of flow.edges) expect(edges, `${flow.id}: ${id}`).toContain(id);
    }
  });

  it("lists the four services of the reviewer view, each also a box on the map", () => {
    expect(SERVICE_CARDS.map((card) => card.name)).toEqual(["Argo CD", "Jenkins", "Grafana", "Homepage"]);
    for (const card of SERVICE_CARDS) {
      expect(NODES.map((node) => node.id), card.id).toContain(card.id);
      // The addresses are the server's to send (app/environment_data), not the page's.
      expect(card, card.id).not.toHaveProperty("href");
      expect(JSON.stringify(card), card.id).not.toMatch(/lab\.internal|https?:/);
    }
  });

  it("publishes no internal hostnames, addresses or node names", () => {
    const text = [
      ...NODES.flatMap((node) => [node.label, node.what, node.scope ?? "", ...node.evidence.flatMap((item) => [item.label, item.href]), node.follow?.label ?? ""]),
      ...EDGES.map((edge) => edge.label),
      ...FLOWS.flatMap((flow) => [flow.label, flow.blurb]),
    ];
    for (const line of text) for (const pattern of FORBIDDEN) expect(line).not.toMatch(pattern);
  });
});
