import { afterEach, describe, expect, it, vi } from "vitest";
import { cachedRenders, deviceScale, openImage } from "./pageSource";

const canvas = (width = 10, height = 10) => Object.assign(document.createElement("canvas"), { width, height });

describe("cachedRenders", () => {
  it("draws a page once however often it is asked for, and at once the second time", async () => {
    const drawn: number[] = [];
    const { render, peek } = cachedRenders(async (number) => {
      drawn.push(number);
      return canvas();
    });

    expect(peek(3, 400, 560)).toBeUndefined();
    const [first, again] = await Promise.all([render(3, 400, 560), render(3, 400, 560)]);
    expect(again).toBe(first);
    expect(await render(3, 400, 560)).toBe(first);
    expect(peek(3, 400, 560)).toBe(first);
    expect(drawn).toEqual([3]);
    // A page at another size is another drawing.
    await render(3, 800, 1120);
    expect(drawn).toEqual([3, 3]);
  });

  it("keeps the latest few pages, dropping the one asked for longest ago", async () => {
    const { render, peek } = cachedRenders(async () => canvas(), 2);
    await render(1, 100, 100);
    await render(2, 100, 100);
    await render(1, 100, 100);
    await render(3, 100, 100);

    expect(peek(1, 100, 100)).toBeDefined();
    expect(peek(3, 100, 100)).toBeDefined();
    expect(peek(2, 100, 100)).toBeUndefined();
  });

  it("forgets a drawing that failed, so the next ask tries again", async () => {
    let fail = true;
    const { render, peek } = cachedRenders(async () => {
      if (fail) throw new Error("no");
      return canvas();
    });

    await expect(render(1, 100, 100)).rejects.toThrow("no");
    expect(peek(1, 100, 100)).toBeUndefined();
    fail = false;
    await expect(render(1, 100, 100)).resolves.toBeDefined();
  });
});

describe("deviceScale", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("follows the screen's sharpness, from 1 to 2", () => {
    for (const [ratio, wanted] of [[0.5, 1], [1, 1], [1.5, 1.5], [3, 2]] as const) {
      vi.stubGlobal("devicePixelRatio", ratio);
      expect(deviceScale()).toBe(wanted);
    }
  });
});

describe("openImage", () => {
  const drawImage: unknown[][] = [];
  const picture = (outcome: "load" | "error") => class {
    naturalWidth = 800;
    naturalHeight = 1000;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_: string) {
      queueMicrotask(() => (outcome === "load" ? this.onload?.() : this.onerror?.()));
    }
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    drawImage.length = 0;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, writable: true, value: () => null });
  });

  it("is a book of one page as wide as the picture is, drawn to the size asked for", async () => {
    vi.stubGlobal("Image", picture("load"));
    vi.stubGlobal("devicePixelRatio", 2);
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, writable: true, value: () => ({ drawImage: (...args: unknown[]) => drawImage.push(args) }) });

    const source = await openImage("/assets/book-x.jpg");
    expect(source.pages).toBe(1);
    expect(source.ratio).toBe(0.8);
    const page = await source.render(1, 400, 500);
    expect([page.width, page.height]).toEqual([800, 1000]);
    expect(drawImage).toHaveLength(1);
    expect(source.peek(1, 400, 500)).toBe(page);
    expect(() => source.destroy()).not.toThrow();
  });

  it("says so when the picture cannot be loaded, or the browser cannot draw it", async () => {
    vi.stubGlobal("Image", picture("error"));
    await expect(openImage("/assets/missing.jpg")).rejects.toThrow("could not be loaded");

    vi.stubGlobal("Image", picture("load"));
    const source = await openImage("/assets/book-x.jpg");
    await expect(source.render(1, 400, 500)).rejects.toThrow("cannot draw");
  });
});
