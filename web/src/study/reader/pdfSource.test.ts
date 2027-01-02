import { beforeEach, describe, expect, it, vi } from "vitest";

// Plain stubs, not vi.fn: vitest 5 fails a test when a vi.fn rejects, even when the code under test handles it.
const pdf = vi.hoisted(() => {
  const state = {
    options: undefined as Record<string, unknown> | undefined,
    renders: [] as { number: number; viewport: { width: number; height: number } }[],
    destroyed: 0,
    dropped: 0,
    failWith: undefined as { name: string } | undefined,
    pages: 3,
  };
  const page = (number: number) => ({
    getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    render: ({ viewport }: { viewport: { width: number; height: number } }) => {
      state.renders.push({ number, viewport });
      return { promise: Promise.resolve() };
    },
  });
  return { state, page };
});
vi.mock("pdfjs-dist", () => ({
  getDocument: (options: Record<string, unknown>) => {
    pdf.state.options = options;
    return {
      promise: pdf.state.failWith ? Promise.reject(pdf.state.failWith) : Promise.resolve({ numPages: pdf.state.pages, getPage: async (n: number) => pdf.page(n) }),
      destroy: async () => void (pdf.state.destroyed += 1),
    };
  },
}));
vi.mock("@/content/pdfRead", () => ({ workerFor: () => ({ shared: true }), dropWorker: () => void (pdf.state.dropped += 1) }));

import { openPdf } from "./pdfSource";

beforeEach(() => {
  Object.assign(pdf.state, { options: undefined, renders: [], destroyed: 0, dropped: 0, failWith: undefined, pages: 3 });
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, writable: true, value: () => ({}) });
});

describe("openPdf", () => {
  it("asks for the file a piece at a time, on the site's own worker and without what the content security policy forbids", async () => {
    await openPdf("/assets/book-x.pdf");

    expect(pdf.state.options).toMatchObject({
      url: "/assets/book-x.pdf",
      worker: { shared: true },
      disableWorkerRendering: true,
      useWasm: false,
      useWorkerFetch: false,
      disableFontFace: true,
      useSystemFonts: false,
      enableXfa: false,
      disableAutoFetch: true,
    });
    expect(pdf.state.options?.rangeChunkSize).toBeGreaterThan(0);
  });

  it("counts the pages and takes the first page's shape, then draws a page at the width asked for", async () => {
    const source = await openPdf("/assets/book-x.pdf");
    expect(source.pages).toBe(3);
    expect(source.ratio).toBe(0.75);

    const page = await source.render(2, 300, 400);
    expect(pdf.state.renders).toHaveLength(1);
    expect(pdf.state.renders[0]).toMatchObject({ number: 2 });
    // 600 wide at scale 1; drawn 300 wide at the screen's own sharpness (1 in jsdom).
    expect(page.width).toBe(300);
    expect(page.height).toBe(400);
    expect(await source.render(2, 300, 400)).toBe(page);
    expect(pdf.state.renders).toHaveLength(1);
  });

  it("frees the document when the book is closed", async () => {
    const source = await openPdf("/assets/book-x.pdf");
    source.destroy();
    expect(pdf.state.destroyed).toBe(1);
  });

  it("stops the shared worker after a failure a damaged file does not explain, and keeps it after one it does", async () => {
    pdf.state.failWith = { name: "InvalidPDFException" };
    await expect(openPdf("/assets/book-x.pdf")).rejects.toMatchObject({ name: "InvalidPDFException" });
    expect(pdf.state.dropped).toBe(0);
    expect(pdf.state.destroyed).toBe(1);

    pdf.state.failWith = { name: "UnknownErrorException" };
    await expect(openPdf("/assets/book-x.pdf")).rejects.toMatchObject({ name: "UnknownErrorException" });
    expect(pdf.state.dropped).toBe(1);
  });
});
