import { afterEach, describe, expect, it, vi } from "vitest";
import { onSky, setSky, sky } from "./store";

afterEach(() => setSky({ progress: 1, dim: 1, lost: false }));

describe("the sky's state", () => {
  it("is open sky, dimmed for reading, until a page says otherwise", () => {
    expect(sky).toEqual({ progress: 1, dim: 1, lost: false });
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

  it("changes only what it is told to", () => {
    setSky({ dim: 0.25 });
    setSky({ lost: true });

    expect(sky).toEqual({ progress: 1, dim: 0.25, lost: true });
  });
});
