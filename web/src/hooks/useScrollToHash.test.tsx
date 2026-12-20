import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollToHash } from "./useScrollToHash";

function Page({ timeoutMs, children }: { timeoutMs?: number; children?: React.ReactNode }) {
  useScrollToHash(timeoutMs);
  return <>{children}</>;
}

let scrolled: string[];

beforeEach(() => {
  scrolled = [];
  // jsdom does not lay out pages, so it has no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn(function (this: Element) { scrolled.push(this.id); });
});

afterEach(() => {
  window.history.replaceState({}, "", "/");
  vi.useRealTimers();
});

describe("useScrollToHash", () => {
  it("does nothing without a fragment", () => {
    render(<Page><section id="limits" /></Page>);
    expect(scrolled).toEqual([]);
  });

  it("jumps to a target that is already rendered", () => {
    window.history.replaceState({}, "", "/decisions#limits");
    render(<Page><section id="limits" /></Page>);
    expect(scrolled).toEqual(["limits"]);
  });

  it("waits for a target that appears later, then jumps once", async () => {
    window.history.replaceState({}, "", "/journal#slow-disks-and-a-stop-line");
    const { rerender } = render(<Page />);
    expect(scrolled).toEqual([]);

    await act(async () => rerender(<Page><article id="slow-disks-and-a-stop-line" /></Page>));
    await act(async () => rerender(<Page><article id="slow-disks-and-a-stop-line" /><p>A later change</p></Page>));
    expect(scrolled).toEqual(["slow-disks-and-a-stop-line"]);
  });

  it("gives up when the target never appears", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/decisions#nowhere");
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    render(<Page timeoutMs={100} />);

    act(() => vi.advanceTimersByTime(100));
    expect(disconnect).toHaveBeenCalled();
    expect(scrolled).toEqual([]);
    disconnect.mockRestore();
  });
});
