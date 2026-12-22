import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, resolveRoute } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});


describe("Platform Lab application routes", () => {
  it("shows explicit live unavailability rather than a fabricated healthy state", async () => {
    window.history.replaceState({}, "", "/observability");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(await screen.findByRole("img", { name: "Live health is not available" })).toBeInTheDocument();
  });

  it("serves the Eagle home at the home address and its old alias, with its own bar and nothing under the hero, and asks for no status", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", fetcher);

    for (const path of ["/", "/portfolio"]) {
      window.history.replaceState({}, "", path);
      const { container, unmount } = render(<App />);

      const headings = await screen.findAllByRole("heading", { level: 1 });
      expect(headings.map((heading) => heading.textContent), path).toEqual(["Watch from altitude"]);
      expect(container.querySelector(".site-header"), path).toBeNull();
      expect(screen.getByRole("navigation", { name: "Primary" }), path).toBeInTheDocument();
      expect(screen.queryByRole("heading", { level: 2 }), path).toBeNull();
      expect(container.querySelector("footer"), path).toBeNull();
      unmount();
    }
    // The hero shows no live data, so the home page makes no request for it.
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not start private dashboard authentication on the public host", async () => {
    window.history.replaceState({}, "", "/ops");
    vi.stubGlobal("fetch", vi.fn());

    render(<App />);

    expect(await screen.findByText(/tailscale-only operations host/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  // Some pages load on first use (React.lazy), and on a busy CI node that can take longer than the default 1 s:
  // build #27 failed here while the cluster's disk was overloaded (the whole suite took 294 s), though the same
  // commit passed in GitHub Actions. So each heading gets up to 10 s, and the walk through all the pages 2 minutes.
  const HEADING_WAIT = { timeout: 10_000 };

  it("routes every public page, and the older addresses, through the same live React shell", async () => {
    const cases = [
      ["/about", "A homelab run like production."],
      ["/resume", "Sebastien Atemnkeng, DevSecOps engineer."],
      ["/architecture", "The whole cluster, on one page."],
      ["/environment", "Explore the running platform."],
      ["/hiring", "Explore the running platform."],
      ["/kubernetes", "Seven nodes, one cluster."],
      ["/ci-cd", "Build once. Promote the digest."],
      ["/ci-cd/run", "One commit, from merge to staging."],
      ["/devsecops/admission", "The cluster says no."],
      ["/kubernetes/inventory", "Everything it runs, right now."],
      ["/kubernetes/restore-drill", "Back up, restore beside it, compare."],
      ["/devsecops", "Every gate, in order."],
      ["/security", "Every gate, in order."],
      ["/observability", "Watch what is actually running."],
      ["/projects", "The whole cluster, on one page."],
      ["/docs", "The whole cluster, on one page."],
      ["/work", "The whole cluster, on one page."],
      ["/work/platform", "Seven nodes, one cluster."],
      ["/work/delivery", "Build once. Promote the digest."],
      ["/work/observability", "Watch what is actually running."],
      ["/kubernetes/", "Seven nodes, one cluster."],
    ];

    for (const [path, title] of cases) {
      window.history.replaceState({}, "", path);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1 }, HEADING_WAIT)).toHaveTextContent(title);
      unmount();
    }
  }, 120_000);

  it("offers four ways in from the primary navigation, and Explore environment and source from the footer", () => {
    window.history.replaceState({}, "", "/architecture");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);

    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    const links = within(navigation).getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links).toEqual(["/", "/architecture", "/about", "/resume", "/environment"]);
    const footer = screen.getByRole("navigation", { name: "Secondary navigation" });
    expect(within(footer).getByRole("link", { name: "Explore environment" })).toHaveAttribute("href", "/environment");
    expect(within(footer).getByRole("link", { name: "Get in touch" })).toHaveAttribute("href", "/about#contact");
    expect(within(footer).getAllByRole("link")).toHaveLength(3);
  });

  it("lets keyboard users skip the navigation, on public pages and on the private dashboard", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    for (const path of ["/architecture", "/kubernetes", "/dashboard"]) {
      window.history.replaceState({}, "", path);
      const { container, unmount } = render(<App />);
      const first = container.querySelector("a[href], button, summary");
      expect(first, path).toHaveTextContent("Skip to content");
      expect(first, path).toHaveAttribute("href", "#content");
      const target = container.querySelector("#content");
      expect(target, path).toHaveAttribute("tabindex", "-1");
      expect(target?.compareDocumentPosition(container.querySelector(".site-header")!), path)
        .toBe(Node.DOCUMENT_POSITION_PRECEDING);
      unmount();
    }
  });

  it("marks the current page, also when it is reached through an older address", () => {
    window.history.replaceState({}, "", "/hiring");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);

    expect(within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("link", { name: "Explore environment" }))
      .toHaveAttribute("aria-current", "page");
  });

  it("serves the private dashboard at /dashboard and at its older /ops address", async () => {
    for (const path of ["/dashboard", "/ops"]) {
      window.history.replaceState({}, "", path);
      vi.stubGlobal("fetch", vi.fn());
      const { unmount } = render(<App />);
      expect(await screen.findByText(/tailscale-only operations host/i)).toBeInTheDocument();
      expect(fetch).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("resolves trailing slashes and aliases before routing", () => {
    expect(resolveRoute("/")).toBe("/");
    expect(resolveRoute("")).toBe("/");
    expect(resolveRoute("/kubernetes/")).toBe("/kubernetes");
    expect(resolveRoute("/work/platform")).toBe("/kubernetes");
    expect(resolveRoute("/ops")).toBe("/dashboard");
    expect(resolveRoute("/security")).toBe("/devsecops");
  });

  it("shows a not-found page for an unknown route", () => {
    window.history.replaceState({}, "", "/does-not-exist");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("This route is not part of the lab.");
  });
});
