import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicApplication } from "@/api/status";

const feed = vi.hoisted(() => ({ value: { status: "unavailable", checked_at: null, loading: false, stale: true } as Record<string, unknown> }));
vi.mock("@/hooks/usePublicStatus", () => ({ usePublicStatus: () => feed.value }));

import { LiveCluster } from "./LiveCluster";

const app = (name: string, project: string, sync: PublicApplication["sync"] = "Synced", health: PublicApplication["health"] = "Healthy"): PublicApplication => ({
  name, project, namespace: "x", sync, health, auto: true,
});

describe("live cluster", () => {
  beforeEach(() => {
    feed.value = { status: "healthy", checked_at: "2026-12-21T10:20:30Z", loading: false, stale: false, applications: [app("alloy", "platform"), app("cert-manager", "platform"), app("api", "workloads", "OutOfSync", "Degraded")] };
  });

  it("lists every application it was given as a labelled point, grouped by project, and totals them", () => {
    render(<LiveCluster />);

    expect(screen.getByRole("status")).toHaveTextContent("3 applications");
    expect(screen.getByRole("status")).toHaveTextContent("2 healthy · 2 synced · 10:20:30 UTC");
    const groups = screen.getByRole("list", { name: "Applications by project" });
    expect(groups).toHaveTextContent("platform2");
    expect(groups).toHaveTextContent("workloads1");
    expect(screen.getByRole("button", { name: "api: OutOfSync, Degraded" })).toHaveAttribute("data-tone", "bad");
    expect(screen.getByRole("button", { name: "alloy: Synced, Healthy" })).toHaveAttribute("data-tone", "good");
  });

  it("reads a point out on focus, keeps it on click, and lets go on a second click", () => {
    render(<LiveCluster />);
    const point = screen.getByRole("button", { name: "api: OutOfSync, Degraded" });

    fireEvent.focus(point);
    expect(screen.getByRole("status")).toHaveTextContent("api");
    expect(screen.getByRole("status")).toHaveTextContent("workloads · OutOfSync · Degraded");
    fireEvent.blur(point);
    expect(screen.getByRole("status")).toHaveTextContent("3 applications");

    fireEvent.click(point);
    expect(point).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("api");
    fireEvent.click(point);
    expect(point).toHaveAttribute("aria-pressed", "false");
  });

  it("says the feed cannot be reached and draws nothing, rather than sample points", () => {
    feed.value = { status: "unavailable", checked_at: null, loading: false, stale: true };
    const { container } = render(<LiveCluster />);

    expect(screen.getByRole("status")).toHaveTextContent("The live feed is not reachable.");
    expect(screen.queryByRole("list", { name: "Applications by project" })).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("says it is reading while the first answer is on its way", () => {
    feed.value = { status: "unavailable", checked_at: null, loading: true, stale: true };
    render(<LiveCluster />);
    expect(screen.getByRole("status")).toHaveTextContent("Reading the live feed");
  });

  it("links to the full inventory", () => {
    render(<LiveCluster />);
    expect(screen.getByRole("link", { name: /All applications, with their states/ })).toHaveAttribute("href", "/kubernetes/inventory");
  });
});
