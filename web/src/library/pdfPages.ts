import * as pdfjs from "pdfjs-dist";
import { dropWorker, workerFor } from "@/content/pdfRead";

/**
 * How many pages a PDF on this computer has, counted in the browser before it is sent (the library keeps the number with the book).
 * Reads the file into memory once and drops it straight after; null when the file cannot be read as a PDF, and the form then asks
 * the person for the number.
 */
export async function countPdfPages(file: File): Promise<number | null> {
  let task: ReturnType<typeof pdfjs.getDocument> | null = null;
  try {
    task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      worker: workerFor(),
      disableWorkerRendering: true,
      useWasm: false,
      useWorkerFetch: false,
      disableFontFace: true,
      useSystemFonts: false,
      enableXfa: false,
      verbosity: 0,
    });
    return (await task.promise).numPages;
  } catch (error) {
    const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name: unknown }).name) : "";
    if (!["PasswordException", "InvalidPDFException", "MissingPDFException", "FormatError"].includes(name)) dropWorker();
    return null;
  } finally {
    if (task) void task.destroy();
  }
}
