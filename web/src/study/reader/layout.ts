/**
 * How a book's pages are sized. The text of a question is set in CSS columns the width of one page's window and turned by sliding
 * the column strip, so the layout only has to say how big a page and its window are. On a wide screen two pages are open, a left
 * and a right, each 786 x 1040 at most; on anything narrower one page fills the window above the pager.
 */
export const SPREAD_QUERY = "(min-width: 1100px)";

export interface Layout {
  pageW: number;
  pageH: number;
  stageW: number;
  padX: number;
  padTop: number;
  footBottom: number;
  winW: number;
  winH: number;
  gap: number;
  /** The question's heading size in px. */
  question: number;
}

export function stageLayout(width: number, height: number, twoPage: boolean): Layout {
  if (!twoPage) {
    const pageH = Math.min(1040, Math.max(280, height - 134));
    const pageW = Math.min(786, Math.max(220, width - 20), pageH * (786 / 1040));
    const padX = Math.min(92, Math.max(22, Math.round(width * 0.05)));
    const padTop = Math.min(72, Math.max(36, Math.round(pageH * 0.05)));
    const scale = Math.min(pageW / 786, pageH / 1040);
    const winW = Math.max(120, pageW - padX * 2);
    const winH = Math.max(160, pageH - padTop - Math.max(46, Math.round(80 * scale)));
    return { pageW, pageH, stageW: pageW, padX, padTop, footBottom: 30, winW, winH, gap: 40, question: Math.max(24, Math.min(34, pageW * 0.043)) };
  }
  // Two pages leave room for the 74px gap and the 46px arrow on each side.
  const clampW = Math.max(280, width);
  const chrome = 256;
  const maxH = Math.max(300, height - 52 - 12 - 130);
  let pageH = Math.min(1040, maxH);
  const pageW = Math.min(786, Math.max(220, (clampW - chrome) / 2), pageH * (786 / 1040));
  pageH = pageW * (1040 / 786);
  const scale = pageW / 786;
  const padX = Math.round(92 * scale);
  const padTop = Math.round(72 * scale);
  const winW = Math.max(120, pageW - padX * 2);
  const winH = Math.max(160, pageH - padTop - Math.round(80 * scale));
  return { pageW, pageH, stageW: pageW * 2, padX, padTop, footBottom: 30, winW, winH, gap: 40, question: Math.max(24, Math.min(34, pageW * 0.043)) };
}

/** A rough page count for a question that has not been opened yet, so the contents and the progress bar have numbers from the start. */
export function estimatePages(html: string, hasDiagram: boolean): number {
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return Math.max(1, Math.ceil(text.length / 1400) + (hasDiagram ? 1 : 0));
}

/** What a book of pictured pages needs to place: the size of one page and of the stage (one page or two). */
export type PageLayout = Pick<Layout, "pageW" | "pageH" | "stageW">;

/**
 * How big the pages of a book of PDF pages or pictures are. `ratio` is a page's width over its height, so a portrait A4 sheet and a
 * landscape slide both fill the stage as far as the window allows; the window's limits are the ones stageLayout uses. A single page on a
 * wide window (`arrows`) has the round arrows at its sides, as a spread does, so it leaves them the same room; on a narrow window the
 * pager sits under the page and the page takes the width.
 */
export function pageLayout(width: number, height: number, twoPage: boolean, ratio: number, arrows = twoPage): PageLayout {
  if (!twoPage) {
    const limitH = Math.min(1040, Math.max(280, height - 134));
    const pageW = Math.min(1500, Math.max(220, width - (arrows ? 256 : 20)), limitH * ratio);
    return { pageW, pageH: pageW / ratio, stageW: pageW };
  }
  const maxH = Math.max(300, height - 52 - 12 - 130);
  const pageW = Math.min(1500, Math.max(220, (Math.max(280, width) - 256) / 2), Math.min(1040, maxH) * ratio);
  return { pageW, pageH: pageW / ratio, stageW: pageW * 2 };
}
