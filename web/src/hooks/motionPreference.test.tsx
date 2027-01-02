import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionToggle } from "@/components/MotionToggle";
import { MOTION_KEY, isMotionPaused, setMotionPaused, useMotionPaused } from "./motionPreference";
import { useReducedMotion } from "./useMotion";

function deviceAsks(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"), media: query,
    addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false, onchange: null,
  }));
}

describe("the visitor's pause-motion switch", () => {
  beforeEach(() => { deviceAsks(false); setMotionPaused(false); localStorage.clear(); });
  afterEach(() => { setMotionPaused(false); vi.unstubAllGlobals(); });

  it("puts data-motion=still on <html> and remembers it under one key, and removes both when turned off", () => {
    localStorage.setItem("unrelated", "kept");
    setMotionPaused(true);
    expect(isMotionPaused()).toBe(true);
    expect(document.documentElement.dataset.motion).toBe("still");
    expect(localStorage.getItem(MOTION_KEY)).toBe("still");
    setMotionPaused(false);
    expect(document.documentElement.dataset.motion).toBeUndefined();
    expect(localStorage.getItem(MOTION_KEY)).toBeNull();
    // Only its own key was written and removed.
    expect(localStorage.getItem("unrelated")).toBe("kept");
  });

  it("re-renders whoever reads it, and makes useReducedMotion true for every part that stands still for that", () => {
    const paused = renderHook(() => useMotionPaused());
    const reduced = renderHook(() => useReducedMotion());
    expect(paused.result.current).toBe(false);
    expect(reduced.result.current).toBe(false);
    act(() => setMotionPaused(true));
    expect(paused.result.current).toBe(true);
    expect(reduced.result.current).toBe(true);
  });

  it("still works for the visit when the browser refuses storage", () => {
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    expect(() => setMotionPaused(true)).not.toThrow();
    expect(isMotionPaused()).toBe(true);
    refuse.mockRestore();
  });

  it("is a button that says what it does, and turns motion off and on", () => {
    render(<MotionToggle />);
    const pause = screen.getByRole("button", { name: "Pause motion" });
    expect(pause).not.toHaveAttribute("aria-pressed");
    fireEvent.click(pause);
    expect(document.documentElement.dataset.motion).toBe("still");
    const play = screen.getByRole("button", { name: "Play motion" });
    fireEvent.click(play);
    expect(document.documentElement.dataset.motion).toBeUndefined();
    expect(screen.getByRole("button", { name: "Pause motion" })).toBeInTheDocument();
  });

  it("is not shown where the device already asks for reduced motion", () => {
    deviceAsks(true);
    render(<MotionToggle />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(renderHook(() => useReducedMotion()).result.current).toBe(true);
  });
});
