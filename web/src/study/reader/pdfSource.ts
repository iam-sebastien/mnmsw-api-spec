import * as pdfjs from "pdfjs-dist";
import { dropWorker, workerFor } from "@/content/pdfRead";
import { cachedRenders, deviceScale, type PageSource } from "./pageSource";

/** Refusals that a damaged, protected or wrong file explains: the worker is fine after them. */
const FILE_PROBLEMS = new Set(["PasswordException", "InvalidPDFException", "MissingPDFException", "FormatError"]);

/**
 * A PDF as a book of pictured pages. The only file besides content/pdfRead.ts that touches pdf.js, and it is loaded with the reader
 * only. The file is asked for a piece at a time (the server answers byte ranges), so the first page shows before a large book has
 * come down, and pages are drawn on the page's own canvas: the worker, WebAssembly and font files are off, as the content security
 * policy requires (see pdfRead.ts), and fonts that are not inside the file are drawn with pdf.js's own outlines.
 */
export async function openPdf(url: string, headers?: Record<string, string>): Promise<PageSource> {
  const task = pdfjs.getDocument({
    url,
    // A private book asks for the editor's token on every piece it fetches.
    ...(headers ? { httpHeaders: headers } : {}),
    worker: workerFor(),
    disableWorkerRendering: true,
    useWasm: false,
    useWorkerFetch: false,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    disableAutoFetch: true,
    rangeChunkSize: 262_144,
    verbosity: 0,
  });
  try {
    const document_ = await task.promise;
    const first = (await document_.getPage(1)).getViewport({ scale: 1 });
    const { render, peek } = cachedRenders(async (number, width) => {
      const page = await document_.getPage(number);
      const viewport = page.getViewport({ scale: (width * deviceScale()) / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot draw the page.");
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      return canvas;
    });
    return { pages: document_.numPages, ratio: first.width / first.height, render, peek, destroy: () => void task.destroy() };
  } catch (error) {
    const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name: unknown }).name) : "";
    if (!FILE_PROBLEMS.has(name)) dropWorker();
    await task.destroy();
    throw error;
  }
}
