import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFiles } from "@/content/notes";
import { MAX_PDF_PAGES, type PdfLine } from "@/content/notesPdf";
import { NotesPage } from "./NotesPage";

// The page is tested with the PDF reader replaced, since pdf.js needs a real browser and its worker. A plain stub, not
// vi.fn, because vitest 5 fails a test when a vi.fn rejects. The real reader is tried in a browser, on real PDFs.
type Read = { lines: PdfLine[]; pages: number };
const reader = vi.hoisted(() => {
  const stub = {
    calls: 0,
    next: (() => Promise.resolve({ lines: [], pages: 0 })) as () => Promise<Read>,
    readPdfLines: (): Promise<Read> => {
      stub.calls += 1;
      return stub.next();
    },
  };
  return stub;
});
vi.mock("@/content/pdfRead", () => ({ readPdfLines: reader.readPdfLines }));

const line = (text: string): PdfLine => ({ text, height: 11 });
const QA: Read = { lines: [line("What is a socket?"), line("An endpoint for talking."), line("What is a pipe?"), line("It joins two commands.")], pages: 1 };
const pdf = (name: string, size = 1000) => {
  const one = new File(["%PDF-1.7"], name, { type: "application/pdf" });
  Object.defineProperty(one, "size", { value: size });
  return one;
};
const add = (...files: File[]) => fireEvent.change(screen.getByLabelText(/Notes files/), { target: { files } });
const status = () => screen.getAllByRole("status")[0]!;

beforeEach(() => {
  window.localStorage.clear();
  reader.calls = 0;
  reader.next = () => Promise.resolve(QA);
});

describe("NotesPage with PDF files", () => {
  it("offers PDF files, and says what size they may be", () => {
    render(<NotesPage />);
    const input = screen.getByLabelText(/Notes files/);
    expect(input.getAttribute("accept")).toMatch(/\.pdf/);
    expect(input.getAttribute("accept")).toMatch(/application\/pdf/);
    expect(screen.getByText(/a PDF up to 10 MB/)).toBeInTheDocument();
    expect(screen.getByText(/In a PDF, a line that ends with a question mark is a question/)).toBeInTheDocument();
  });

  it("reads a PDF into notes named after the file and keeps them like any other file's", async () => {
    render(<NotesPage />);
    add(pdf("linux-networking.pdf"));

    expect(await screen.findByText("Added 2 notes from linux-networking.pdf.")).toBeInTheDocument();
    expect(screen.getByText("What is a socket?")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Files added")).getByText("linux-networking.pdf")).toBeInTheDocument();
    const stored = loadFiles(window.localStorage);
    expect(stored.map((one) => [one.name, one.notes.map((note) => [note.book, note.question])])).toEqual([
      ["linux-networking.pdf", [["Linux networking", "What is a socket?"], ["Linux networking", "What is a pipe?"]]],
    ]);
  });

  it("says it is reading while the PDF is read, and then says what it added", async () => {
    render(<NotesPage />);
    let finish: (value: Read) => void = () => undefined;
    reader.next = () => new Promise<Read>((resolve) => void (finish = resolve));

    add(pdf("slow.pdf"));
    expect(await screen.findByText("Reading the PDF…")).toBeInTheDocument();

    await act(async () => finish(QA));
    expect(await screen.findByText("Added 2 notes from slow.pdf.")).toBeInTheDocument();
    expect(screen.queryByText("Reading the PDF…")).toBeNull();
  });

  it("takes a PDF well over the 500 KB a text file may be, up to 10 MB, and refuses one beyond that without reading it", async () => {
    render(<NotesPage />);
    add(pdf("big.pdf", 6_000_000));
    expect(await screen.findByText("Added 2 notes from big.pdf.")).toBeInTheDocument();
    expect(reader.calls).toBe(1);

    add(pdf("huge.pdf", 10_000_001));
    expect(await screen.findByText("huge.pdf is larger than 10 MB, so it was not added.")).toBeInTheDocument();
    expect(reader.calls).toBe(1);
    expect(loadFiles(window.localStorage).map((one) => one.name)).toEqual(["big.pdf"]);

    // A text file keeps its own, smaller limit.
    add(new File(["x".repeat(500_001)], "notes.md"));
    expect(await screen.findByText("notes.md is larger than 500 KB, so it was not added.")).toBeInTheDocument();
  });

  it("says why a PDF gave no notes, and still adds the other files", async () => {
    render(<NotesPage />);
    reader.next = () => Promise.resolve({ lines: [{ text: "", height: 0 }], pages: 4 });
    add(pdf("scan.pdf"), new File(["## What is a socket?\nAn endpoint.\n"], "linux.md"));

    expect(await screen.findByText("Added 1 note from linux.md.")).toBeInTheDocument();
    expect(within(status()).getByText(/scan\.pdf: This PDF has no text to read\./)).toBeInTheDocument();
    expect(loadFiles(window.localStorage).map((one) => one.name)).toEqual(["linux.md"]);
  });

  it("says when only the first pages of a long PDF were read", async () => {
    render(<NotesPage />);
    reader.next = () => Promise.resolve({ lines: QA.lines, pages: MAX_PDF_PAGES + 5 });
    add(pdf("long.pdf"));

    expect(await screen.findByText(`Added 2 notes from long.pdf. Only the first ${MAX_PDF_PAGES} of ${MAX_PDF_PAGES + 5} pages were read.`)).toBeInTheDocument();
  });

  it("says the PDF could not be read when the reader fails in a way it did not expect", async () => {
    render(<NotesPage />);
    reader.next = async () => {
      throw new Error("worker went away");
    };
    add(pdf("odd.pdf"));

    expect(await screen.findByText("odd.pdf: This PDF could not be read.")).toBeInTheDocument();
    expect(screen.queryByText(/worker went away/)).toBeNull();
    expect(loadFiles(window.localStorage)).toEqual([]);
  });

  it("replaces a PDF's notes when the same file is added again", async () => {
    render(<NotesPage />);
    add(pdf("linux.pdf"));
    await screen.findByText("Added 2 notes from linux.pdf.");

    reader.next = () => Promise.resolve({ lines: [line("Only one now?"), line("Yes.")], pages: 1 });
    add(pdf("linux.pdf"));
    await screen.findByText("Added 1 note from linux.pdf.");

    expect(loadFiles(window.localStorage).map((one) => [one.name, one.notes.length])).toEqual([["linux.pdf", 1]]);
  });
});
