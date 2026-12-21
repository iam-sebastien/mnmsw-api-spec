import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, resolveRoute } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

function openLabTopics() {
  fireEvent.click(screen.getByText("Lab topics"));
}

describe("Platform Lab application routes", () => {
  it("shows explicit live unavailability rather than a fabricated healthy state", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Sebastien/i);
    expect(screen.getByText("Platform engineer")).toBeInTheDocument();
    expect(await screen.findByText(/no live status source is currently reachable/i)).toBeInTheDocument();
  });

  it("shows the public architecture explorer on the architecture route without requesting private data", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", fetcher);

    for (const path of ["/architecture"]) {
      window.history.replaceState({}, "", path);
      const { unmount } = render(<App />);

      expect(await screen.findByRole("heading", { name: "Trace the platform." })).toBeInTheDocument();
      expect(fetcher.mock.calls.some(([url]) => String(url).includes("/api/ops/overview"))).toBe(false);
      unmount();
    }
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
      ["/hiring", "The hiring view."],
      ["/explore", "Explore the homelab."],
      ["/architecture", "A platform you can trace."],
      ["/kubernetes", "A cluster built from parts you can name."],
      ["/ci-cd", "Build once. Promote the digest."],
      ["/ci-cd/run", "One commit, from merge to staging."],
      ["/devsecops/admission", "The cluster says no."],
      ["/kubernetes/inventory", "Everything Argo CD runs, right now."],
      ["/kubernetes/restore-drill", "Back up, restore beside it, compare."],
      ["/devsecops", "Controls that travel with the artifact."],
      ["/security", "Controls that travel with the artifact."],
      ["/observability", "Observe what is actually running."],
      ["/decisions", "Every choice has a cost."],
      ["/journal", "Engineering is a record of choices."],
      ["/projects", "Systems built to be operated."],
      ["/docs", "The decisions are part of the product."],
      ["/portfolio", "Sebastien"],
      ["/work", "Selected work."],
      ["/work/platform", "A Kubernetes platform on Proxmox."],
      ["/work/delivery", "One image from merge to staging."],
      ["/work/observability", "A shared view of platform health."],
      ["/kubernetes/", "A cluster built from parts you can name."],
    ];

    for (const [path, title] of cases) {
      window.history.replaceState({}, "", path);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1 }, HEADING_WAIT)).toHaveTextContent(title);
      unmount();
    }
  }, 120_000);

  it("links every page the portfolio promises from the primary navigation, and the private dashboard from the footer", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);

    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    openLabTopics();
    const links = within(navigation).getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links).toEqual(expect.arrayContaining([
      "/work", "/explore", "/about", "/hiring", "/architecture", "/kubernetes", "/ci-cd", "/devsecops", "/observability", "/decisions", "/journal",
    ]));
    const footer = screen.getByRole("navigation", { name: "Secondary navigation" });
    expect(within(footer).getByRole("link", { name: "Hiring view" })).toHaveAttribute("href", "/hiring");
    expect(within(footer).getByRole("link", { name: "Operations (private)" })).toHaveAttribute("href", "/dashboard");
  });

  it("lets keyboard users skip the navigation, on public pages and on the private dashboard", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    for (const path of ["/", "/kubernetes", "/dashboard"]) {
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
    window.history.replaceState({}, "", "/security");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);
    openLabTopics();

    expect(screen.getByRole("link", { name: "DevSecOps" })).toHaveAttribute("aria-current", "page");
  });

  it("marks the parent section on a page under it, without calling it the current page", () => {
    window.history.replaceState({}, "", "/ci-cd/run");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);
    openLabTopics();

    expect(screen.getByRole("link", { name: "CI/CD & GitOps" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "About" })).not.toHaveAttribute("aria-current");
  });

  it("marks DevSecOps on the admission page under it", () => {
    window.history.replaceState({}, "", "/devsecops/admission");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);
    openLabTopics();

    expect(screen.getByRole("link", { name: "DevSecOps" })).toHaveAttribute("aria-current", "true");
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
    expect(resolveRoute("/journal/")).toBe("/journal");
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
