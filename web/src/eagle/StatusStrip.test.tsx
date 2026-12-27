import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicApplication } from "@/api/status";
import { StatusStrip, figures } from "./StatusStrip";

afterEach(() => {
  vi.unstubAllGlobals();
});

function app(name: string, sync: PublicApplication["sync"] = "Synced", health: PublicApplication["health"] = "Healthy"): PublicApplication {
  return { name, project: "platform", namespace: name, sync, health, auto: true };
}

/** A feed answer, with the check time a moment ago unless the test says otherwise. */
function feed(body: Record<string, unknown>) {
  const checked_at = new Date(Date.now() - 5_000).toISOString();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ checked_at, ...body }) }));
}

describe("figures: what the strip may say", () => {
  const fresh = { stale: false };

  it("counts synced and healthy applications out of the whole list", () => {
    const applications = [app("a"), app("b", "OutOfSync"), app("c", "Synced", "Progressing"), app("d", "Unknown", "Degraded")];

    expect(figures({ status: "healthy", applications, ...fresh })).toEqual({ platform: "healthy", total: 4, synced: 2, healthy: 2 });
  });

  it("passes on a degraded platform with its counts", () => {
    expect(figures({ status: "degraded", applications: [app("a", "OutOfSync", "Degraded")], ...fresh })).toEqual({
      platform: "degraded",
      total: 1,
      synced: 0,
      healthy: 0,
    });
  });

  it.each([
    ["the feed is unavailable", { status: "unavailable" as const, applications: [app("a")], stale: false }],
    ["the answer is out of date", { status: "healthy" as const, applications: [app("a")], stale: true }],
    ["the answer has no application list", { status: "healthy" as const, stale: false }],
    ["the application list is empty", { status: "healthy" as const, applications: [], stale: false }],
  ])("says nothing when %s", (_name, input) => {
    expect(figures(input)).toBeNull();
  });
});

describe("the live strip under the headline", () => {
  it("shows the platform state and the two counts, and links them to the list they came from", async () => {
    feed({ status: "healthy", applications: [app("argocd"), app("grafana"), app("kyverno", "OutOfSync", "Progressing")] });
    render(<StatusStrip />);

    const link = await screen.findByRole("link", { name: /See every application/ });
    expect(link).toHaveAttribute("href", "/kubernetes/inventory");
    expect(within(link).getByText("Platform").nextElementSibling).toHaveTextContent("Healthy");
    expect(within(link).getByText("Apps synced to Git").nextElementSibling).toHaveTextContent("2 of 3");
    expect(within(link).getByText("Apps healthy").nextElementSibling).toHaveTextContent("2 of 3");
    // The state is written out, not carried by the dot's colour alone.
    expect(within(link).getByText("Healthy", { selector: "dd" })).toBeInTheDocument();
  });

  it("says Degraded in words when the platform is degraded", async () => {
    feed({ status: "degraded", applications: [app("argocd", "Synced", "Degraded")] });
    render(<StatusStrip />);

    const link = await screen.findByRole("link", { name: /See every application/ });
    expect(within(link).getByText("Platform").nextElementSibling).toHaveTextContent("Degraded");
    expect(within(link).getByText("Apps healthy").nextElementSibling).toHaveTextContent("0 of 1");
  });

  it("asks the public status feed, and nothing else", async () => {
    feed({ status: "healthy", applications: [app("argocd")] });
    render(<StatusStrip />);
    await screen.findByRole("link");

    const fetcher = vi.mocked(fetch);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe("/api/public/status");
  });

  it("holds its place, silently, until the first answer", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = render(<StatusStrip />);

    const placeholder = container.querySelector(".eh-status");
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(placeholder).toBeEmptyDOMElement();
  });

  it.each([
    ["the feed says it is unavailable", () => feed({ status: "unavailable", checked_at: null })],
    ["the request fails", () => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))],
    ["the server answers with an error", () => vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }))],
  ])("shows one plain line and no numbers when %s", async (_name, arrange) => {
    arrange();
    const { container } = render(<StatusStrip />);

    expect(await screen.findByText("Live status unavailable right now")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("shows no numbers from an answer that is more than a minute old", async () => {
    const old = new Date(Date.now() - 10 * 60_000).toISOString();
    feed({ status: "healthy", checked_at: old, applications: [app("argocd")] });
    const { container } = render(<StatusStrip />);

    expect(await screen.findByText("Live status is out of date")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("drops an application whose name is not a Kubernetes name, so a host name never gets counted or shown", async () => {
    feed({
      status: "healthy",
      applications: [app("argocd"), { name: "example-host.lab.internal", sync: "Synced", health: "Healthy", auto: true }],
    });
    const { container } = render(<StatusStrip />);

    const link = await screen.findByRole("link", { name: /See every application/ });
    expect(within(link).getByText("Apps synced to Git").nextElementSibling).toHaveTextContent("1 of 1");
    expect(container.textContent).not.toMatch(/lab\.internal/);
  });
});
