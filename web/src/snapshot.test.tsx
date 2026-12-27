import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicStatus } from "@/api/status";
import { App } from "@/App";
import { SnapshotNotice } from "@/components/SnapshotNotice";
import { StatusStrip } from "@/eagle/StatusStrip";
import { usePublicStatus } from "@/hooks/usePublicStatus";
import { EnvironmentPage } from "@/pages/EnvironmentPage";
import { isSnapshot, snapshotDate, snapshotStatusUrl } from "./snapshot";

/** A saved copy of the status feed, taken days before the tests run: synthetic names, never the cluster's. */
const SAVED = {
  status: "healthy",
  checked_at: "2026-12-19T12:00:00Z",
  applications: [
    { name: "app-01", project: "platform", namespace: "ns-01", sync: "Synced", health: "Healthy", auto: true },
    { name: "app-02", project: "platform", namespace: "ns-02", sync: "Synced", health: "Degraded", auto: true },
    { name: "app-03", project: "platform", namespace: "ns-03", sync: "OutOfSync", health: "Progressing", auto: false },
  ],
};

function serve(payload: unknown, ok = true) {
  const fetcher = vi.fn().mockResolvedValue({ ok, json: async () => payload });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

const urls = (fetcher: ReturnType<typeof vi.fn>) => fetcher.mock.calls.map(([url]) => url);

beforeEach(() => {
  vi.stubEnv("MODE", "snapshot");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState({}, "", "/");
});

describe("snapshot mode: what it is", () => {
  it("is on only for the snapshot Vite mode, and reads its saved copy from beside the page", () => {
    expect(isSnapshot()).toBe(true);
    expect(snapshotStatusUrl()).toBe("/status.json");

    vi.stubEnv("MODE", "production");
    expect(isSnapshot()).toBe(false);
  });

  it("writes the date of the copy the same way everywhere, or nothing when it has none", () => {
    expect(snapshotDate("2026-12-19T23:59:59Z")).toBe("19 Dec 2026");
    expect(snapshotDate(null)).toBeNull();
    expect(snapshotDate("not a time")).toBeNull();
  });
});

describe("snapshot mode: the data", () => {
  it("asks for the saved copy and not the cluster's endpoint, and checks it like any other answer", async () => {
    const fetcher = serve({
      ...SAVED,
      nodes: [{ name: "must-not-be-rendered" }],
      applications: [...SAVED.applications, { name: "example-host.lab.internal", sync: "Synced", health: "Healthy", auto: true }],
    });

    const status = await getPublicStatus();

    expect(urls(fetcher)).toEqual(["/status.json"]);
    expect(status.applications?.map((app) => app.name)).toEqual(["app-01", "app-02", "app-03"]);
    expect(status).not.toHaveProperty("nodes");
  });

  it("is unavailable, never made up, when the saved copy is missing or unreadable", async () => {
    serve({}, false);
    await expect(getPublicStatus()).resolves.toEqual({ status: "unavailable", checked_at: null });

    serve({ status: "healthy", checked_at: "yesterday" });
    await expect(getPublicStatus()).resolves.toEqual({ status: "unavailable", checked_at: null });
  });

  it("does not call a saved copy out of date, and does not poll for a change that cannot come", async () => {
    vi.useFakeTimers();
    const fetcher = serve(SAVED);

    const { result } = renderHook(() => usePublicStatus(true));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    expect(result.current.checked_at).toBe(SAVED.checked_at);
    expect(result.current.stale).toBe(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60_000); });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("still polls, and still calls old data stale, in the normal build", async () => {
    vi.stubEnv("MODE", "production");
    vi.useFakeTimers();
    const fetcher = serve(SAVED);

    const { result } = renderHook(() => usePublicStatus(true));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.stale).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(61_000); });

    expect(urls(fetcher)).toEqual(["/api/public/status", "/api/public/status", "/api/public/status"]);
  });
});

describe("snapshot mode: what the pages say", () => {
  it("gives the home strip the date of the copy, and never calls it live", async () => {
    serve(SAVED);
    render(<StatusStrip />);

    const link = await screen.findByRole("link", { name: /saved copy from 19 Dec 2026/i });
    expect(link).toHaveAttribute("href", "/kubernetes/inventory");
    expect(within(link).getByText("On 19 Dec 2026")).toBeInTheDocument();
    // Two of the three are in step with Git; only one is healthy.
    expect(within(link).getByText("2 of 3")).toBeInTheDocument();
    expect(within(link).getByText("1 of 3")).toBeInTheDocument();
    expect(link.textContent).not.toMatch(/live|out of date/i);
  });

  it("says there is no saved status, not that live status is down, when the copy is missing", async () => {
    serve({}, false);
    render(<StatusStrip />);

    expect(await screen.findByText("No saved status in this copy")).toBeInTheDocument();
    expect(screen.queryByText(/live status/i)).toBeNull();
    expect(document.body.textContent).not.toMatch(/\d of \d/);
  });

  it("puts one note under the header, with the date, and nothing at all in the normal build", () => {
    const { container, rerender } = render(<SnapshotNotice checkedAt={SAVED.checked_at} loading={false} />);
    expect(screen.getByRole("note")).toHaveTextContent("A saved copy of the cluster's public status, taken 19 Dec 2026. The platform itself is private.");

    rerender(<SnapshotNotice checkedAt={null} loading />);
    expect(screen.getByRole("note")).toHaveTextContent("A saved copy of the cluster's public status. The platform itself is private.");

    rerender(<SnapshotNotice checkedAt={null} loading={false} />);
    expect(screen.getByRole("note")).toHaveTextContent("This copy has no cluster data. The platform itself is private.");

    vi.stubEnv("MODE", "production");
    rerender(<SnapshotNotice checkedAt={SAVED.checked_at} loading={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("names the four services on Explore environment but links to none of them, nor to the private dashboard", () => {
    const { container } = render(<EnvironmentPage />);

    const options = screen.getByRole("list", { name: "Services behind the sign-in" });
    expect(within(options).getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent))
      .toEqual(["Argo CD", "Jenkins", "Grafana", "Homepage"]);
    expect(within(options).queryAllByRole("link")).toHaveLength(0);
    const hrefs = [...container.querySelectorAll("a[href]")].map((link) => link.getAttribute("href"));
    expect(hrefs.filter((href) => /lab\.internal|\/dashboard|\/ops/.test(href ?? ""))).toEqual([]);
    expect(container.textContent).toMatch(/private network/);
    expect(container.textContent).not.toMatch(/invited tailnet/);
  });

  it("keeps the links in the normal build", () => {
    vi.stubEnv("MODE", "production");
    const { container } = render(<EnvironmentPage />);

    expect(screen.getByRole("list", { name: "Services you can open after signing in" })).toBeInTheDocument();
    expect(container.querySelector('a[href="/dashboard"]')).not.toBeNull();
  });
});

describe("snapshot mode: the whole site", () => {
  it("shows the note on an inner page and reads nothing from the server but the saved copy", async () => {
    const fetcher = serve(SAVED);
    window.history.replaceState({}, "", "/architecture");
    render(<App />);

    expect(await screen.findByRole("note")).toHaveTextContent("taken 19 Dec 2026");
    await waitFor(() => expect(urls(fetcher).length).toBeGreaterThan(0));
    expect(new Set(urls(fetcher))).toEqual(new Set(["/status.json"]));
  });

  it("has no private dashboard: that address is not found, and nothing is asked of the API for it", async () => {
    const fetcher = serve(SAVED);
    for (const path of ["/dashboard", "/ops"]) {
      window.history.replaceState({}, "", path);
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("This route is not part of the lab.");
      unmount();
    }

    expect(urls(fetcher).filter((url) => /api\/(config|ops)/.test(String(url)))).toEqual([]);
  });

  it("serves the home page with its strip, asking only for the saved copy", async () => {
    const fetcher = serve(SAVED);
    window.history.replaceState({}, "", "/");
    render(<App />);

    expect(await screen.findByText("On 19 Dec 2026")).toBeInTheDocument();
    expect(new Set(urls(fetcher))).toEqual(new Set(["/status.json"]));
  });
});
