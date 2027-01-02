import * as pdfjs from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";

/**
 * The pdf.js worker the Books reader uses (study/reader/pdfSource.ts). It is loaded with the reader only, so the library and
 * its worker are not part of any page's first load. The worker is the site's own file, as the content security policy requires.
 * One worker serves every PDF opened on the page (a new one would be started for every PDF). It is made on the first PDF,
 * stopped by the reader if a read fails in a way a damaged file does not explain, and ends with the page.
 */
let shared: { worker: pdfjs.PDFWorker; port: Worker } | null = null;

export function workerFor(): pdfjs.PDFWorker {
  if (shared === null) {
    const port = new PdfWorker();
    shared = { port, worker: new pdfjs.PDFWorker({ port } as unknown as ConstructorParameters<typeof pdfjs.PDFWorker>[0]) };
  }
  return shared.worker;
}

export function dropWorker() {
  shared?.worker.destroy();
  shared?.port.terminate();
  shared = null;
}
