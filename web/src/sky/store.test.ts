import { afterEach, describe, expect, it, vi } from "vitest";
import { onSky, setSky, sky } from "./store";

afterEach(() => setSky({ progress: 1, dim: 1, drift: 0, lost: false }));

describe("the sky's state", () => {
  it("is open sky, dimmed for reading, until a page says otherwise", () => {
    expect(sky).toEqual({ progress: 1, dim: 1, drift: 0, lost: false });
  });

  it("tells every listener once per change, and nothing when nothing changed", () => {
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = onSky(first);
    onSky(second);

    setSky({ progress: 0.4 });
    setSky({ progress: 0.4 });
    setSky({ dim: 0 });

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    expect(sky).toMatchObject({ progress: 0.4, dim: 0 });

    stopFirst();
    setSky({ progress: 0.9 });
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(3);
  });

  it("tells its listeners when the drift changes too, once per change", () => {
    const listener = vi.fn();
    onSky(listener);

    setSky({ drift: 0.6 });
    setSky({ drift: 0.6 });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(sky.drift).toBe(0.6);
  });

  it("changes only what it is told to", () => {
    setSky({ dim: 0.25 });
    setSky({ lost: true });

    expect(sky).toEqual({ progress: 1, dim: 0.25, drift: 0, lost: true });
  });
});
