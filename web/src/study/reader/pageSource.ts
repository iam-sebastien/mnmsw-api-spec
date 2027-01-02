/**
 * What the Books reader turns: a book of pictured pages. A PDF (pdfSource.ts) and a picture (below) both give the same three
 * things: how many pages there are, how wide a page is next to its height, and a page drawn at a size. Nothing here knows pdf.js,
 * so the reader and its tests do not either.
 */
export interface PageSource {
  pages: number;
  /** A page's width over its height, from the first page. */
  ratio: number;
  /** Page `number` (from 1) drawn to fill `width` x `height` CSS pixels, at the screen's own sharpness; asked for again, it is not drawn again. */
  render(number: number, width: number, height: number): Promise<HTMLCanvasElement>;
  /** The page if it has been drawn at this size already, at once, or nothing. The turning leaf uses it so an old page never flashes blank. */
  peek(number: number, width: number, height: number): HTMLCanvasElement | undefined;
  destroy(): void;
}

/** Twice the pixels at most: sharper than that costs memory on a large screen and shows nothing. */
export const deviceScale = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));

const key = (number: number, width: number, height: number) => `${number}:${Math.round(width)}x${Math.round(height)}`;

/**
 * Keeps the last `limit` pages drawn, and shares a draw already under way, so a turn (which asks for the old pages again) and the
 * pages read ahead cost one draw each. A draw that fails is forgotten, so the next ask tries again.
 */
export function cachedRenders(draw: (number: number, width: number, height: number) => Promise<HTMLCanvasElement>, limit = 10) {
  const done = new Map<string, HTMLCanvasElement>();
  const pending = new Map<string, Promise<HTMLCanvasElement>>();
  const render = (number: number, width: number, height: number) => {
    const id = key(number, width, height);
    const have = done.get(id);
    if (have) {
      done.delete(id);
      done.set(id, have);
      return Promise.resolve(have);
    }
    const under = pending.get(id);
    if (under) return under;
    const started = draw(number, Math.round(width), Math.round(height)).then(
      (canvas) => {
        pending.delete(id);
        done.set(id, canvas);
        for (const old of done.keys()) {
          if (done.size <= limit) break;
          done.delete(old);
        }
        return canvas;
      },
      (error: unknown) => {
        pending.delete(id);
        throw error;
      },
    );
    pending.set(id, started);
    return started;
  };
  const peek = (number: number, width: number, height: number) => done.get(key(number, width, height));
  return { render, peek };
}

/** A picture as a one-page book. */
export function openImage(url: string, headers?: Record<string, string>): Promise<PageSource> {
  if (headers) return openImageWith(url, headers);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(pictureSource(image, image.naturalWidth, image.naturalHeight, () => undefined));
    image.onerror = () => reject(new Error("The picture could not be loaded."));
    image.src = url;
  });
}

/**
 * A picture that needs a header to be fetched (a private one): fetched with it and drawn from memory, so the page needs no
 * `blob:` source for images (the content security policy allows none).
 */
async function openImageWith(url: string, headers: Record<string, string>): Promise<PageSource> {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error("The picture could not be loaded.");
  const bitmap = await createImageBitmap(await response.blob());
  return pictureSource(bitmap, bitmap.width, bitmap.height, () => bitmap.close());
}

function pictureSource(picture: CanvasImageSource, width: number, height: number, destroy: () => void): PageSource {
  const { render, peek } = cachedRenders(async (_number, wide, high) => {
    const scale = deviceScale();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(wide * scale);
    canvas.height = Math.round(high * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot draw the picture.");
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return canvas;
  });
  return { pages: 1, ratio: width / height, render, peek, destroy };
}
