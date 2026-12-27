import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useContextLoss } from "./useContextLoss";

const lose = (canvas: HTMLElement) => {
  const event = new Event("webglcontextlost", { cancelable: true });
  canvas.dispatchEvent(event);
  return event;
};

describe("losing the graphics context", () => {
  it("tells the caller, and lets the browser offer the context back", () => {
    const canvas = document.createElement("canvas");
    const onLost = vi.fn();
    renderHook(() => useContextLoss(canvas, onLost));
    const event = lose(canvas);
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("is quiet once the scene has gone: giving the context back on purpose is not a failure", () => {
    const canvas = document.createElement("canvas");
    const onLost = vi.fn();
    const view = renderHook(() => useContextLoss(canvas, onLost));
    view.unmount();
    lose(canvas);
    expect(onLost).not.toHaveBeenCalled();
  });

  it("calls the latest callback, not the one it was first given", () => {
    const canvas = document.createElement("canvas");
    const first = vi.fn();
    const second = vi.fn();
    const view = renderHook(({ callback }) => useContextLoss(canvas, callback), { initialProps: { callback: first } });
    view.rerender({ callback: second });
    lose(canvas);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("does nothing before there is a canvas", () => {
    expect(() => renderHook(() => useContextLoss(undefined, vi.fn()))).not.toThrow();
  });
});
