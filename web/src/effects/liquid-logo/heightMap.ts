// Adapted from paper-design/liquid-logo, https://github.com/paper-design/liquid-logo
// file src/hero/parse-logo-image.ts at commit 689bb38a1e0d5a6a8baf2d34847635eefde19994.
// Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0);
// the full terms are in ./LICENSE.
// Changes: the mask comes from this site's own brand mark (drawn with Path2D) instead of an uploaded image, the
// solver works on typed arrays and takes its size and iteration count as arguments (the logo is small, so it runs
// at a much lower resolution), and nothing is encoded to PNG or uploaded.

/** The brand mark's "M", from app/static/assets/platform-mark.svg (64 x 64 view box). */
export const BRAND_MARK_PATH = "M17 45V19h8l7 10 7-10h8v26h-7V29l-8 11-8-11v16z";
const BRAND_MARK_VIEWBOX = 64;

export interface HeightMap {
  width: number;
  height: number;
  /** RGBA bytes: white outside the shape, darker towards the middle of each stroke. */
  data: Uint8ClampedArray;
}

/**
 * Turns an inside/outside mask into the bevel texture the liquid shader reads: a Poisson solve
 * (u_xx + u_yy = C, u = 0 on the boundary), normalised and remapped with a power curve.
 */
export function buildHeightMap(mask: Uint8Array, width: number, height: number, iterations: number): HeightMap {
  if (mask.length !== width * height) throw new Error("mask size does not match its dimensions");
  const inside = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height && mask[y * width + x] === 1;

  // Boundary: shape pixels with at least one neighbour outside the shape.
  const boundary = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue;
      let edge = false;
      for (let ny = y - 1; ny <= y + 1 && !edge; ny++) {
        for (let nx = x - 1; nx <= x + 1 && !edge; nx++) {
          if (!inside(nx, ny)) edge = true;
        }
      }
      if (edge) boundary[y * width + x] = 1;
    }
  }

  const C = 0.01;
  let u = new Float32Array(width * height);
  let next = new Float32Array(width * height);
  const at = (x: number, y: number, field: Float32Array) => (inside(x, y) ? field[y * width + x] : 0);
  for (let iter = 0; iter < iterations; iter++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (mask[i] !== 1 || boundary[i] === 1) {
          next[i] = 0;
          continue;
        }
        next[i] = (C + at(x + 1, y, u) + at(x - 1, y, u) + at(x, y + 1, u) + at(x, y - 1, u)) / 4;
      }
    }
    [u, next] = [next, u];
  }

  let max = 0;
  for (const value of u) if (value > max) max = value;

  const alpha = 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const gray = mask[i] === 1 && max > 0 ? 255 * (1 - Math.pow(u[i] / max, alpha)) : 255;
    data.set([gray, gray, gray, 255], i * 4);
  }
  return { width, height, data };
}

/** Rasterises the brand mark into a square mask. Needs a 2D canvas, so it runs only in the browser. */
export function rasterizeBrandMark(size: number): Uint8Array | null {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context || typeof Path2D === "undefined") return null;
  // The mark's strokes span x 17..47 and y 19..45 of the 64 view box; zoom so the letter fills the texture.
  const scale = size / (BRAND_MARK_VIEWBOX * 0.58);
  context.setTransform(scale, 0, 0, scale, size / 2 - 32 * scale, size / 2 - 32 * scale);
  context.fillStyle = "#000";
  context.fill(new Path2D(BRAND_MARK_PATH));
  const pixels = context.getImageData(0, 0, size, size).data;
  const mask = new Uint8Array(size * size);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3] > 127 ? 1 : 0;
  return mask;
}
