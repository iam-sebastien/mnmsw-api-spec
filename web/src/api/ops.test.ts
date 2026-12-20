import { describe, expect, it } from "vitest";
import { parseOperationsOverview } from "./ops";

describe("private operations API boundary", () => {
  it("keeps only fields rendered by the private dashboard", () => {
    expect(parseOperationsOverview({
      checked_at: "2026-12-19T12:00:00Z",
      sources: { kubernetes: "healthy", argocd: "degraded", workloads: "healthy", prometheus: "healthy", extra: "secret" },
      nodes: [{ name: "cp-a", ready: true, version: "v1.34.13", internal_ip: "10.0.0.1" }],
      applications: [{ name: "portfolio", namespace: "app-dev", health: "Healthy", sync: "Synced", revision: "abc" }],
      workloads: [{ name: "web", namespace: "app-dev", desired: 1, ready: 1, available: 1, updated: 1 }],
      pods: [{ name: "web-abc", namespace: "app-dev", phase: "Running", restarts: 0 }],
      metrics: { cpu_cores: 0.5, memory_bytes: 4096, unknown_metric: 7 },
      integrations: { jenkins: "unavailable", token: "must-not-be-rendered" },
      reviewer_links: [
        { id: "argocd", label: "Argo CD", href: "https://argocd.lab.internal/applications", extra: "ignored" },
        { id: "homepage", label: "Homepage", href: "https://reviewer-homepage.taila775f0.ts.net/" },
      ],
      secret: "must-not-be-rendered",
    })).toEqual({
      checked_at: "2026-12-19T12:00:00Z",
      sources: { kubernetes: "healthy", argocd: "degraded", workloads: "healthy", prometheus: "healthy" },
      nodes: [{ name: "cp-a", ready: true, version: "v1.34.13" }],
      applications: [{ name: "portfolio", namespace: "app-dev", health: "Healthy", sync: "Synced", revision: "abc" }],
      workloads: [{ name: "web", namespace: "app-dev", desired: 1, ready: 1, available: 1, updated: 1 }],
      pods: [{ name: "web-abc", namespace: "app-dev", phase: "Running", restarts: 0 }],
      metrics: { cpu_cores: 0.5, memory_bytes: 4096 },
      integrations: { jenkins: "unavailable" },
      reviewer_links: [
        { id: "argocd", label: "Argo CD", href: "https://argocd.lab.internal/applications" },
        { id: "homepage", label: "Homepage", href: "https://reviewer-homepage.taila775f0.ts.net/" },
      ],
    });
  });

  it("rejects malformed, stale-shaped, or non-finite response data", () => {
    expect(parseOperationsOverview(null)).toBeNull();
    expect(parseOperationsOverview({ nodes: "not-a-list" })).toBeNull();
    expect(parseOperationsOverview({
      checked_at: null,
      sources: {},
      nodes: [],
      applications: [],
      workloads: [],
      pods: [],
      metrics: { cpu_cores: Number.NaN },
      integrations: {},
    })).toBeNull();
  });

  it("keeps only supported HTTPS service links in the private response", () => {
    const parsed = parseOperationsOverview({
      checked_at: null,
      sources: { kubernetes: "healthy", argocd: "healthy", workloads: "healthy", prometheus: "healthy" },
      nodes: [],
      applications: [],
      workloads: [],
      pods: [],
      metrics: {},
      integrations: { jenkins: "unavailable" },
      reviewer_links: [
        { id: "argocd", label: "Argo CD", href: "https://argocd.lab.internal/applications", token: "discard" },
        { id: "homepage", label: "Homepage", href: "https://reviewer-homepage.taila775f0.ts.net/" },
        { id: "jenkins", label: "Jenkins", href: "http://jenkins.lab.internal/" },
        { id: "other", label: "Other", href: "https://outside.example/" },
        { id: "toString", label: "Untrusted", href: "https://argocd.lab.internal/" },
      ],
    });

    expect(parsed?.reviewer_links).toEqual([
      { id: "argocd", label: "Argo CD", href: "https://argocd.lab.internal/applications" },
      { id: "homepage", label: "Homepage", href: "https://reviewer-homepage.taila775f0.ts.net/" },
    ]);
  });

  it("defaults missing service links to an empty list", () => {
    expect(parseOperationsOverview({
      checked_at: null,
      sources: { kubernetes: "unavailable", argocd: "unavailable", workloads: "unavailable", prometheus: "unavailable" },
      nodes: [],
      applications: [],
      workloads: [],
      pods: [],
      metrics: {},
      integrations: { jenkins: "unavailable" },
    })?.reviewer_links).toEqual([]);
  });
});
