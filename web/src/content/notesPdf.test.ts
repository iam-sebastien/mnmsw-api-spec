import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PDF_PAGES, notesFromPdfLines, pageLines, readPdfNotes, type PdfItem, type PdfLine } from "@/content/notesPdf";

// A plain stub, not vi.fn: vitest 5 fails a test when a vi.fn rejects, even when the code under test handles it.
type Read = { lines: PdfLine[]; pages: number };
const reader = vi.hoisted(() => {
  const stub = {
    calls: [] as unknown[][],
    next: (() => Promise.resolve({ lines: [], pages: 0 })) as () => Promise<Read>,
    readPdfLines: (...args: unknown[]): Promise<Read> => {
      stub.calls.push(args);
      return stub.next();
    },
  };
  return stub;
});
vi.mock("@/content/pdfRead", () => ({ readPdfLines: reader.readPdfLines }));
const reads = (value: Read) => void (reader.next = () => Promise.resolve(value));
const fails = (error: Error) => void (reader.next = async () => { throw error; });

const GAP: PdfLine = { text: "", height: 0 };
const line = (text: string, height = 11): PdfLine => ({ text, height });
const code = (text: string): PdfLine => ({ text, height: 11, mono: true });
const text = (notes: ReturnType<typeof notesFromPdfLines>[number]) => notes.answer.map((block) => (block.kind === "code" ? `[code] ${block.text}` : block.text));

describe("pageLines", () => {
  const piece = (str: string, y: number, endsLine: boolean, extra: Partial<PdfItem> = {}): PdfItem => ({ str, y, height: 11, endsLine, mono: false, ...extra });

  it("joins the pieces of a line, squeezes its spaces and ends it where the PDF does", () => {
    const lines = pageLines([piece("What is", 700, false), piece("  a   socket?", 700, true), piece("An endpoint.", 686, true)]);
    expect(lines.map((one) => one.text)).toEqual(["What is a socket?", "An endpoint."]);
  });

  it("puts a gap where the space between lines is much wider than the page's usual one", () => {
    const lines = pageLines([piece("A", 700, true), piece("B", 686, true), piece("C", 672, true), piece("D", 620, true)]);
    expect(lines.map((one) => one.text)).toEqual(["A", "B", "C", "", "D"]);
  });

  it("keeps the biggest type of a line, and calls a line code only when every piece of it is monospaced", () => {
    const lines = pageLines([
      piece("Kubernetes", 700, true, { height: 18 }),
      piece("kubectl ", 680, false, { mono: true }),
      piece("get pods", 680, true, { mono: true }),
      piece("run ", 666, false, { mono: true }),
      piece("this", 666, true),
    ]);
    expect(lines).toEqual([{ text: "Kubernetes", height: 18 }, { text: "kubectl get pods", height: 11, mono: true }, { text: "run this", height: 11 }]);
  });

  it("drops blank lines and copes with a page with no text", () => {
    expect(pageLines([piece("   ", 700, true)])).toEqual([]);
    expect(pageLines([])).toEqual([]);
  });
});

describe("notesFromPdfLines", () => {
  it("makes a note of each line that ends with a question mark, with the lines under it as its answer", () => {
    const notes = notesFromPdfLines("Linux", [line("What is a socket?"), line("An endpoint for talking to another process."), GAP, line("What is a pipe?"), line("It connects two commands.")]);
    expect(notes.map((one) => one.question)).toEqual(["What is a socket?", "What is a pipe?"]);
    expect(notes.map((one) => one.book)).toEqual(["Linux", "Linux"]);
    expect(text(notes[0]!)).toEqual(["An endpoint for talking to another process."]);
    expect(text(notes[1]!)).toEqual(["It connects two commands."]);
  });

  it("joins the lines the page wrapped, and keeps a new line after a finished sentence or before a list item", () => {
    const notes = notesFromPdfLines("B", [
      line("What is a pod?"),
      line("The smallest unit Kubernetes runs. It holds one or"),
      line("more containers that share a network."),
      line("- They are created by a controller"),
      line("- They are replaced, not repaired"),
    ]);
    expect(text(notes[0]!)).toEqual(["The smallest unit Kubernetes runs. It holds one or more containers that share a network.\n- They are created by a controller\n- They are replaced, not repaired"]);
  });

  it("takes away the number or Q label in front of a question and the Answer label in front of an answer", () => {
    const notes = notesFromPdfLines("B", [line("1. What is DNS?"), line("Answer: It turns names into addresses."), line("Q2) What is TLS?"), line("A. It encrypts traffic."), line("• What is HTTP?"), line("A protocol.")]);
    expect(notes.map((one) => one.question)).toEqual(["What is DNS?", "What is TLS?", "What is HTTP?"]);
    expect(notes.map((one) => text(one)[0])).toEqual(["It turns names into addresses.", "It encrypts traffic.", "A protocol."]);
  });

  it("joins a question the page wrapped over two lines", () => {
    const notes = notesFromPdfLines("B", [GAP, line("Explain what happens when you type a URL into a browser and press"), line("Enter?"), line("DNS, then TCP, then TLS, then HTTP.")]);
    expect(notes.map((one) => one.question)).toEqual(["Explain what happens when you type a URL into a browser and press Enter?"]);
  });

  it("leaves the last line of an answer in it when that line is a command or a list item, not the start of the next question", () => {
    const notes = notesFromPdfLines("B", [
      line("How do I list pods?"),
      line("Use kubectl."),
      GAP,
      line("kubectl get pods"),
      line("Why do pods restart?"),
      line("Because a container exited."),
      GAP,
      line("Common causes"),
      line("What is a node?"),
      line("A machine."),
    ]);
    expect(notes.map((one) => one.question)).toEqual(["How do I list pods?", "Why do pods restart?", "What is a node?"]);
    expect(text(notes[0]!).join(" ")).toContain("kubectl get pods");
    // "Common causes" is short, so it is a subheading in the answer above, not the start of a wrapped question.
    expect(text(notes[1]!).join(" ")).toContain("Common causes");
  });

  it("does not take a line in a different size of type for the start of a wrapped question", () => {
    const notes = notesFromPdfLines("B", [line("First?"), line("Fine."), GAP, { text: "Footnote without a stop", height: 8 }, line("Second?"), line("Fine.")]);
    expect(notes.map((one) => one.question)).toEqual(["First?", "Second?"]);
    expect(text(notes[0]!).join(" ")).toContain("Footnote without a stop");
  });

  it("keeps monospaced lines as a code block, line by line, and joins the text around them", () => {
    const notes = notesFromPdfLines("B", [
      line("How do I see sockets?"),
      line("Run this and read the"),
      line("Local Address column:"),
      code("ss -tlnp"),
      code("ss -ulnp"),
      GAP,
      code("netstat -tln"),
      line("Both work."),
    ]);
    expect(text(notes[0]!)).toEqual(["Run this and read the Local Address column:", "[code] ss -tlnp\nss -ulnp\n\nnetstat -tln", "Both work."]);
  });

  it("does not take a monospaced line for a question, even when it ends with a question mark", () => {
    const notes = notesFromPdfLines("B", [line("What does this print?"), code('echo "why?"'), line("The word why followed by a question mark.")]);
    expect(notes.map((one) => one.question)).toEqual(["What does this print?"]);
  });

  it("takes a short line in clearly larger type for the book of the questions after it", () => {
    const notes = notesFromPdfLines("File", [
      line("Before any title?"),
      line("In the file's own book."),
      { text: "Networking:", height: 16 },
      line("What is a socket?"),
      line("An endpoint."),
      { text: "Security", height: 16 },
      line("What is a CVE?"),
      line("A public vulnerability id."),
    ]);
    expect(notes.map((one) => [one.book, one.question])).toEqual([
      ["File", "Before any title?"],
      ["Networking", "What is a socket?"],
      ["Security", "What is a CVE?"],
    ]);
  });

  it("finds no book names when every line has the same size of type, and a question line in big type stays a question", () => {
    const same = notesFromPdfLines("File", [line("One?"), line("Yes."), line("Two?"), line("No.")]);
    expect(same.map((one) => one.book)).toEqual(["File", "File"]);
    const big = notesFromPdfLines("File", [line("Body text here."), line("More body text."), { text: "Is this big one a question?", height: 20 }, line("Yes.")]);
    expect(big.map((one) => one.question)).toEqual(["Is this big one a question?"]);
  });

  it("makes no notes, and no empty ones, from text with no questions", () => {
    expect(notesFromPdfLines("B", [line("Just a paragraph."), GAP, line("Another one.")])).toEqual([]);
    expect(notesFromPdfLines("B", [line("?"), line("1. ?"), line("Real one?"), line("Yes.")]).map((one) => one.question)).toEqual(["Real one?"]);
  });

  it("gives a question with nothing under it an empty answer", () => {
    expect(notesFromPdfLines("B", [line("Alone?")])).toEqual([{ book: "B", question: "Alone?", answer: [] }]);
  });
});

describe("readPdfNotes", () => {
  beforeEach(() => void (reader.calls.length = 0));
  const data = new ArrayBuffer(8);

  it("reads the PDF's lines in the browser and makes notes named after the file", async () => {
    reads({ lines: [line("What is a socket?"), line("An endpoint.")], pages: 2 });
    const result = await readPdfNotes("linux-networking.pdf", data);
    expect(reader.calls).toEqual([[data, MAX_PDF_PAGES]]);
    expect(result.problem).toBeUndefined();
    expect(result.warning).toBeUndefined();
    expect(result.notes.map((one) => [one.book, one.question])).toEqual([["Linux networking", "What is a socket?"]]);
  });

  it("says so when only the first pages were read", async () => {
    reads({ lines: [line("Q?"), line("A.")], pages: MAX_PDF_PAGES + 40 });
    const result = await readPdfNotes("big.pdf", data);
    expect(result.notes).toHaveLength(1);
    expect(result.warning).toBe(`Only the first ${MAX_PDF_PAGES} of ${MAX_PDF_PAGES + 40} pages were read.`);
  });

  it("says why a PDF with no text, or no question, gave no notes", async () => {
    reads({ lines: [GAP, GAP], pages: 3 });
    expect((await readPdfNotes("scan.pdf", data)).problem).toMatch(/no text to read.*Scanned pages/);
    reads({ lines: [line("A paragraph.")], pages: 1 });
    expect((await readPdfNotes("prose.pdf", data)).problem).toMatch(/No questions found.*question mark/);
  });

  it("turns each way pdf.js can refuse a file into a plain sentence, and never throws", async () => {
    for (const [name, words] of [
      ["PasswordException", /password protected/],
      ["InvalidPDFException", /not a PDF that can be read/],
      ["UnexpectedResponseException", /could not be read/],
    ] as const) {
      fails(Object.assign(new Error("internal detail"), { name }));
      const result = await readPdfNotes("x.pdf", data);
      expect(result.problem).toMatch(words);
      expect(result.problem).not.toMatch(/internal detail/);
    }
    // An error with no name of its own gives the same plain sentence.
    fails(new Error("no name of its own"));
    expect((await readPdfNotes("x.pdf", data)).problem).toMatch(/could not be read/);
  });
});
