import * as pdfjs from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";
import { pageLines, type PdfItem, type PdfLine } from "./notesPdf";

/**
 * The only file that touches pdf.js. It is loaded (notesPdf.ts imports it on demand) only when a PDF is chosen, so the
 * library and its worker are not part of any page's first load. The worker is the site's own file, as the content security
 * policy requires; WebAssembly and fetching from the worker are off because the policy does not allow them, and text needs neither.
 * One worker serves every PDF read on the page (the site sends no-store, so a new one would be downloaded each time, and
 * several PDFs chosen together would each start one). It is made on the first PDF, stopped if a read fails in a way a
 * damaged file does not explain, and ends with the page. Pages are never drawn, so the drawing worker is off.
 */
let shared: { worker: pdfjs.PDFWorker; port: Worker } | null = null;

function workerFor(): pdfjs.PDFWorker {
  if (shared === null) {
    const port = new PdfWorker();
    shared = { port, worker: new pdfjs.PDFWorker({ port } as unknown as ConstructorParameters<typeof pdfjs.PDFWorker>[0]) };
  }
  return shared.worker;
}

function dropWorker() {
  shared?.worker.destroy();
  shared?.port.terminate();
  shared = null;
}

/** Refusals that a damaged, protected or wrong file explains: the worker is fine after them. */
const FILE_PROBLEMS = new Set(["PasswordException", "InvalidPDFException", "MissingPDFException", "FormatError"]);

interface Piece {
  str?: string;
  transform?: number[];
  height?: number;
  hasEOL?: boolean;
  fontName?: string;
}

/** The PDF's text as lines, a gap after each page, and how many pages it has (only the first `limit` are read). */
export async function readPdfLines(data: ArrayBuffer, limit: number): Promise<{ lines: PdfLine[]; pages: number }> {
  const task = pdfjs.getDocument({
    worker: workerFor(),
    disableWorkerRendering: true,
    data: new Uint8Array(data),
    useWasm: false,
    useWorkerFetch: false,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    verbosity: 0,
  });
  try {
    const document = await task.promise;
    const lines: PdfLine[] = [];
    for (let number = 1; number <= Math.min(document.numPages, limit); number += 1) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      const items: PdfItem[] = (content.items as Piece[])
        .filter((piece) => typeof piece.str === "string")
        .map((piece) => ({
          str: piece.str ?? "",
          y: piece.transform?.[5] ?? 0,
          height: piece.height ?? 0,
          endsLine: piece.hasEOL === true,
          mono: content.styles[piece.fontName ?? ""]?.fontFamily === "monospace",
        }));
      lines.push(...pageLines(items), { text: "", height: 0 });
    }
    return { lines, pages: document.numPages };
  } catch (error) {
    const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name: unknown }).name) : "";
    if (!FILE_PROBLEMS.has(name)) dropWorker();
    throw error;
  } finally {
    // Frees the document; the worker stays for the next one.
    await task.destroy();
  }
}
