import { afterEach, describe, expect, it, vi } from "vitest";
import { getStorage } from "./storage";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getStorage", () => {
  it("returns the browser's localStorage", () => {
    expect(getStorage()).toBe(window.localStorage);
  });

  it("returns nothing where touching storage throws", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(getStorage()).toBeNull();
  });
});
