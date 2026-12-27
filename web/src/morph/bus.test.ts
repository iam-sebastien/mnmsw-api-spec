import { describe, expect, it, vi } from "vitest";
import { createBus } from "./bus";

describe("the scroll bus", () => {
  it("holds the number it was given and the latest one set", () => {
    const bus = createBus(0.5);
    expect(bus.progress()).toBe(0.5);
    bus.set(0.8);
    expect(bus.progress()).toBe(0.8);
  });

  it("wakes the scene on each change, and not when the number is the same", () => {
    const bus = createBus();
    const wake = vi.fn();
    bus.attach(wake);
    bus.set(0.2);
    bus.set(0.2);
    bus.set(0.3);
    expect(wake).toHaveBeenCalledTimes(2);
  });

  it("stops waking a scene that has let go, and does not let an old scene unhook a new one", () => {
    const bus = createBus();
    const first = vi.fn();
    const second = vi.fn();
    const letGoOfFirst = bus.attach(first);
    bus.attach(second);
    letGoOfFirst();
    bus.set(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("is quiet before any scene is attached", () => {
    expect(() => createBus().set(1)).not.toThrow();
  });
});
