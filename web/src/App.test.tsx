import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, resolveRoute } from "./App";
import { pageMeta } from "./content/pageMeta";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});


describe("Platform Lab application routes", () => {
  it("gives each page its own tab title and description, also when it is reached through an older address", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    const description = () => document.head.querySelector('meta[name="description"]')?.getAttribute("content");

    for (const [path, title, sentence] of [
      ["/resume", "Resume | Sebastien", /resume: experience/i],
      ["/hiring", "Explore environment | Sebastien", /real services/i],
      ["/kubernetes", "Kubernetes | Sebastien", /^Kubeadm on Proxmox/],
      ["/not-a-page", "Page not found | Sebastien", /not part of the lab/],
    ] as const) {
      window.history.replaceState({}, "", path);
      const { unmount } = render(<App />);
      expect(document.title, path).toBe(title);
      expect(description(), path).toMatch(sentence);
      unmount();
    }
    // One description tag is kept up to date, not one added per page.
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  });

  it("shows explicit live unavailability rather than a fabricated healthy state", async () => {
    window.history.replaceState({}, "", "/observability");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(await screen.findByRole("img", { name: "Live health is not available" })).toBeInTheDocument();
  });

  it("serves the home page at the home address and its old alias, in the same frame as every other page, and asks for the status once per visit", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", fetcher);

    for (const path of ["/", "/portfolio"]) {
      window.history.replaceState({}, "", path);
      const { container, unmount } = render(<App />);

      const headings = await screen.findAllByRole("heading", { level: 1 });
      expect(headings.map((heading) => heading.textContent), path).toEqual(["I run a seven-node Kubernetes platform with GitOps delivery."]);
      expect(container.querySelector(".site-header"), path).not.toBeNull();
      expect(screen.getByRole("navigation", { name: "Primary navigation" }), path).toBeInTheDocument();
      expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent), path).toEqual([
        "The run, as a departures board",
        "The cluster, live.",
        "Six pages, each a click from its source",
        "Open the real platform",
      ]);
      expect(container.querySelector("footer"), path).not.toBeNull();
      // The sky is behind the page, once, and it is not announced.
      expect(container.querySelectorAll("canvas.night-sky--fixed"), path).toHaveLength(1);
      unmount();
    }
    // One request per visit, made by the app for the whole page: the status strip is handed the answer, it does not ask again.
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/public/status", "/api/public/status"]);
  });

  it("puts the same sky behind the other public pages, and no photograph", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/about");

    const { container } = render(<App />);

    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(container.querySelectorAll("canvas.night-sky--fixed")).toHaveLength(1);
    expect(container.innerHTML).not.toMatch(/eagle-ground|eagle-flight|haze\.webp/);
  });

  it("serves the interview page at /interview, in the same frame as every other page, with its own title", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/interview");

    const { container } = render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Questions an interviewer would ask about this platform" })).toBeInTheDocument();
    expect(container.querySelector(".site-header")).not.toBeNull();
    expect(container.querySelector(".site-footer")).not.toBeNull();
    expect(container.querySelectorAll("canvas.night-sky--fixed")).toHaveLength(1);
    expect(container.querySelectorAll("details").length).toBeGreaterThan(30);
    expect(document.title).toBe(pageMeta("/interview").title);
  });

  it("serves the notes page at /interview-qa, in the same frame as every other page, with its own title and no notes of its own", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/interview-qa");

    const { container } = render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Your interview notes" })).toBeInTheDocument();
    expect(container.querySelector(".site-header")).not.toBeNull();
    expect(container.querySelector(".site-footer")).not.toBeNull();
    expect(container.querySelectorAll("details.qa-item")).toHaveLength(0);
    expect(document.title).toBe(pageMeta("/interview-qa").title);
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

  it("offers five ways in from the primary navigation, and Explore environment and source from the footer", () => {
    window.history.replaceState({}, "", "/architecture");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);

    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    const links = within(navigation).getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links).toEqual(["/", "/architecture", "/about", "/resume", "/about#contact", "/environment"]);
    // And one group, closed until asked for: the pages that show the platform working.
    expect(within(navigation).getByRole("button", { name: "Evidence" })).toHaveAttribute("aria-expanded", "false");
    const footer = screen.getByRole("navigation", { name: "Secondary navigation" });
    expect(within(footer).getByRole("link", { name: "Explore environment" })).toHaveAttribute("href", "/environment");
    expect(within(footer).getByRole("link", { name: "Interview Q&A" })).toHaveAttribute("href", "/interview");
    expect(within(footer).getByRole("link", { name: "Get in touch" })).toHaveAttribute("href", "/about#contact");
    expect(within(footer).getAllByRole("link")).toHaveLength(4);
  });

  it("lands the Contact link in the header on the Get in touch block, which lists only what the owner published", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/architecture");
    const inner = render(<App />);
    const contact = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("link", { name: "Contact" });
    expect(contact).toHaveAttribute("href", "/about#contact");
    inner.unmount();

    const [path, id] = contact.getAttribute("href")!.split("#");
    window.history.replaceState({}, "", path);
    const about = render(<App />);
    const block = about.container.querySelector(`#${id}`);
    expect(block).not.toBeNull();
    expect(within(block as HTMLElement).getByRole("heading", { name: "Get in touch" })).toBeInTheDocument();
    // No phone number: the page offers the published email and LinkedIn, and nothing else to dial or write to.
    expect(block?.querySelector('a[href^="tel:"]')).toBeNull();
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
