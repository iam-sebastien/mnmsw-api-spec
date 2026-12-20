import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHeightMap, rasterizeBrandMark } from "./heightMap";

const gray = (map: ReturnType<typeof buildHeightMap>, x: number, y: number) => map.data[(y * map.width + x) * 4];

describe("liquid logo height map", () => {
  it("keeps the background white and makes the middle of a shape darker than its edge", () => {
    const size = 21;
    const mask = new Uint8Array(size * size);
    for (let y = 3; y < 18; y++) for (let x = 3; x < 18; x++) mask[y * size + x] = 1;

    const map = buildHeightMap(mask, size, size, 40);

    expect(map.data).toHaveLength(size * size * 4);
    expect(gray(map, 0, 0)).toBe(255);
    expect(gray(map, 3, 10)).toBe(255);
    expect(gray(map, 10, 10)).toBeLessThan(gray(map, 4, 10));
    expect(gray(map, 10, 10)).toBe(0);
    expect(map.data[(10 * size + 10) * 4 + 3]).toBe(255);
  });

  it("returns an all-white map for an empty mask", () => {
    const map = buildHeightMap(new Uint8Array(16), 4, 4, 5);
    expect(Array.from(map.data).every((value) => value === 255)).toBe(true);
  });

  it("refuses a mask that does not match its dimensions", () => {
    expect(() => buildHeightMap(new Uint8Array(3), 2, 2, 1)).toThrow(/does not match/);
  });
});

describe("brand mark rasterisation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns nothing where the browser has no 2D canvas", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(rasterizeBrandMark(8)).toBeNull();
  });

  it("turns opaque pixels of the drawn mark into the mask", () => {
    const pixels = new Uint8ClampedArray(2 * 2 * 4);
    pixels[3] = 255;
    pixels[7] = 100;
    const context = { setTransform: vi.fn(), fill: vi.fn(), fillStyle: "", getImageData: () => ({ data: pixels }) };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
    vi.stubGlobal("Path2D", class { constructor(public path: string) {} });

    expect(Array.from(rasterizeBrandMark(2) ?? [])).toEqual([1, 0, 0, 0]);
    expect(context.fill).toHaveBeenCalledTimes(1);
  });
});
