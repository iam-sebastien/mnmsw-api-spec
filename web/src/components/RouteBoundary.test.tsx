import { lazy, Suspense } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHUNK_RELOAD_KEY, RouteBoundary, isChunkLoadError, mayReloadForChunk, pageActions } from "./RouteBoundary";
import { RouteFallback } from "./RouteFallback";

// What a browser says when a script the page asks for is gone (a tab opened before a new build went out).
const MISSING_SCRIPT = "Failed to fetch dynamically imported module: https://example.test/ui/assets/StudyRoutes-AbCd1234.js";

function Boom({ message = "boom" }: { message?: string }): never {
  throw new Error(message);
}

const originalReload = pageActions.reload;
beforeEach(() => {
  window.sessionStorage.clear();
  pageActions.reload = vi.fn();
  // React reports an error a boundary caught; it is expected here.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  pageActions.reload = originalReload;
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("RouteBoundary", () => {
  it("draws its children when nothing throws", () => {
    render(<RouteBoundary><p>fine</p></RouteBoundary>);
    expect(screen.getByText("fine")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says plainly that the page did not load, and offers a reload and the way home, when a page throws", () => {
    window.history.replaceState({}, "", "/study/linux?q=cron");
    render(<RouteBoundary><Boom /></RouteBoundary>);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("This page did not load.");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // The same address, as a link: it reloads the page with or without script.
    expect(screen.getByRole("link", { name: "Reload this page" })).toHaveAttribute("href", "/study/linux?q=cron");
    expect(screen.getByRole("link", { name: /Return home/ })).toHaveAttribute("href", "/");
    // An ordinary fault is not a reason to reload on the visitor's behalf.
    expect(pageActions.reload).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBeNull();
  });

  it("keeps what is outside it usable: a sibling, such as the navigation, is still there", () => {
    render(
      <>
        <nav aria-label="Primary navigation"><a href="/books">Books</a></nav>
        <RouteBoundary><Boom /></RouteBoundary>
      </>,
    );
    expect(screen.getByRole("link", { name: "Books" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("reloads once when a lazy page's script no longer exists, and says so while it does", async () => {
    const Gone = lazy(() => Promise.reject(new TypeError(MISSING_SCRIPT)));
    render(
      <RouteBoundary>
        <Suspense fallback={<RouteFallback>Loading…</RouteFallback>}><Gone /></Suspense>
      </RouteBoundary>,
    );
    await waitFor(() => expect(pageActions.reload).toHaveBeenCalledTimes(1));
    expect(window.sessionStorage.getItem(CHUNK_RELOAD_KEY)).toMatch(/^\d+$/);
    expect(await screen.findByRole("status")).toHaveTextContent("Reloading…");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not reload a second time inside the minute: it shows the message instead, so a missing file cannot loop", async () => {
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now() - 5_000));
    const Gone = lazy(() => Promise.reject(new TypeError(MISSING_SCRIPT)));
    render(
      <RouteBoundary>
        <Suspense fallback={null}><Gone /></Suspense>
      </RouteBoundary>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("This page did not load.");
    expect(pageActions.reload).not.toHaveBeenCalled();
  });
});

describe("mayReloadForChunk", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  };

  it("allows the first reload, refuses one within a minute, and allows another after it", () => {
    const store = memory();
    expect(mayReloadForChunk(1_000_000, store)).toBe(true);
    expect(mayReloadForChunk(1_000_000 + 59_999, store)).toBe(false);
    expect(mayReloadForChunk(1_000_000 + 60_000, store)).toBe(true);
  });

  it("refuses when it cannot remember, because without a memory nothing stops a loop", () => {
    expect(mayReloadForChunk(1, null)).toBe(false);
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    expect(mayReloadForChunk(1, broken)).toBe(false);
    const readOnly = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    expect(mayReloadForChunk(1, readOnly)).toBe(false);
  });
});

describe("isChunkLoadError", () => {
  it("knows what Chrome, Firefox and Safari say for a script that cannot be imported, and nothing else", () => {
    for (const message of [
      MISSING_SCRIPT,
      "error loading dynamically imported module: https://example.test/x.js",
      "Importing a module script failed.",
      "Loading chunk 12 failed.",
    ]) expect(isChunkLoadError(new TypeError(message)), message).toBe(true);
    const named = new Error("x");
    named.name = "ChunkLoadError";
    expect(isChunkLoadError(named)).toBe(true);
    for (const message of ["Cannot read properties of undefined", "boom", "Network request failed"]) {
      expect(isChunkLoadError(new Error(message)), message).toBe(false);
    }
    expect(isChunkLoadError("a string")).toBe(false);
  });
});
