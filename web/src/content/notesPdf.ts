import { bookOf, toBlocks, type Note, type Parsed } from "./notes";

/**
 * Notes from a PDF. The text comes out of the file as lines, in the order the PDF draws them, each with the height of its
 * type (pdfRead.ts does that with pdf.js, in the browser, when a PDF is chosen). This file turns those lines into notes, and
 * nothing here needs pdf.js, so it is read and tested without it. A PDF has no headings, so the rules are plain guesses:
 *   a line that ends with "?" is a question (a question that wraps over up to three lines is joined),
 *   the lines under it, up to the next question, are its answer (lines the page wrapped are joined again),
 *   a short line in clearly larger type, that is not a question, names the book for the questions after it.
 */

/** The largest PDF the page reads, in bytes. The notes made from it are small; the file may be full of pictures. */
export const MAX_PDF_BYTES = 10_000_000;
/** The most pages read from one PDF. */
export const MAX_PDF_PAGES = 300;

/** One line of a PDF's text; an empty text is a gap (between paragraphs, or at the end of a page). */
export interface PdfLine {
  text: string;
  /** The height of its type, as the PDF gives it. */
  height: number;
  /** Set in a monospaced face, which is how code looks in a PDF. */
  mono?: boolean;
}

/** What pdf.js gives for one piece of text: its string, where it sits on the page, and whether it ends a line. */
export interface PdfItem {
  str: string;
  /** Distance from the bottom of the page: smaller is lower. */
  y: number;
  height: number;
  endsLine: boolean;
  mono: boolean;
}

const GAP: PdfLine = { text: "", height: 0 };
/** A line that was cut because the page ran out of room is not short: below this it is more likely a subheading. */
const WRAPPED_MIN = 40;
const SENTENCE_END = /[.!?:;]$/;
const MARKER = /^\s*(?:[•·▪◦*\-–—]|\d{1,3}[.)]|[a-z][.)])\s+/i;
const LEADING = /^\s*(?:q(?:uestion)?\s*\d*\s*[.:)-]|\d{1,3}\s*[.)]|[•·▪◦*\-–—])\s*/i;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** One page's text pieces as lines; a gap between two lines much wider than the page's usual one is a paragraph break. */
export function pageLines(items: PdfItem[]): PdfLine[] {
  const drawn: { text: string; height: number; y: number; mono: boolean }[] = [];
  let text = "";
  let height = 0;
  let y = 0;
  let mono = true;
  const end = () => {
    const line = text.replace(/\s+/g, " ").trim();
    if (line) drawn.push({ text: line, height, y, mono });
    text = "";
    height = 0;
    mono = true;
  };
  for (const item of items) {
    if (text === "") y = item.y;
    text += item.str;
    height = Math.max(height, item.height);
    // A line is code only when every piece of it is set in a monospaced face.
    if (item.str.trim() !== "" && !item.mono) mono = false;
    if (item.endsLine) end();
  }
  end();
  const gaps = drawn.slice(1).map((line, at) => (drawn[at]?.y ?? 0) - line.y).filter((gap) => gap > 0);
  const usual = median(gaps);
  const lines: PdfLine[] = [];
  drawn.forEach((line, at) => {
    const gap = at === 0 ? 0 : (drawn[at - 1]?.y ?? 0) - line.y;
    if (usual > 0 && gap > usual * 1.6) lines.push(GAP);
    lines.push(line.mono ? { text: line.text, height: line.height, mono: true } : { text: line.text, height: line.height });
  });
  return lines;
}

function clean(question: string): string {
  return question.replace(LEADING, "").replace(/\s+/g, " ").trim();
}

/** A paragraph's lines joined into the sentences the PDF wrapped, except where a list item or a finished sentence starts a new line. */
function reflow(body: string[]): string {
  const out: string[] = [];
  let last = "";
  for (const raw of body) {
    const line = raw.trim();
    if (line === "") {
      out.push("");
      last = "";
    } else if (last !== "" && !SENTENCE_END.test(last) && !MARKER.test(line)) {
      out[out.length - 1] = `${out[out.length - 1] ?? ""} ${line}`;
      last = line;
    } else {
      out.push(line);
      last = line;
    }
  }
  return out.join("\n");
}

/** An answer's lines as text: set-in-monospace lines stay as they are, in a code block; the rest is joined into paragraphs. */
function answerText(answer: PdfLine[]): string {
  const parts: string[] = [];
  let text: string[] = [];
  let code: string[] = [];
  let gap = false;
  const endText = () => {
    if (text.length > 0) parts.push(reflow(text));
    text = [];
  };
  const endCode = () => {
    if (code.length > 0) parts.push(`\`\`\`\n${code.join("\n")}\n\`\`\``);
    code = [];
    gap = false;
  };
  for (const line of answer) {
    if (line.text === "") {
      if (code.length > 0) gap = true;
      else text.push("");
    } else if (line.mono) {
      endText();
      if (gap) code.push("");
      gap = false;
      code.push(line.text);
    } else {
      endCode();
      text.push(line.text);
    }
  }
  endCode();
  endText();
  return parts.join("\n\n").replace(/^\s*a(?:nswer)?\s*[.:)]\s+/i, "");
}

/**
 * The lines just above a question mark line that are the start of the same question, wrapped by the page: one or two
 * lines, set apart from what is above them, in the same size of type, starting like a sentence and not finishing one, the
 * first of them long enough to have run out of room.
 * Without all of that they are the end of the answer above (a command, a list item) and stay there.
 */
function wrappedStart(answer: PdfLine[], line: PdfLine, questionOpen: boolean): number {
  let count = 0;
  while (count < 2 && count < answer.length && (answer[answer.length - 1 - count]?.text ?? "") !== "") count += 1;
  if (count === 0) return 0;
  const tail = answer.slice(answer.length - count);
  const above = answer.length - count;
  const apart = above === 0 ? !questionOpen : answer[above - 1]?.text === "";
  const alike = tail.every((one) => !one.mono && one.height > 0 && Math.abs(one.height - line.height) <= line.height * 0.12);
  const starts = /^[\p{Lu}\d"“(]/u.test(clean(tail[0]?.text ?? ""));
  const unfinished = tail.every((one) => !SENTENCE_END.test(one.text));
  const full = (tail[0]?.text.length ?? 0) >= WRAPPED_MIN;
  return apart && alike && starts && unfinished && full ? count : 0;
}

export function notesFromPdfLines(fileBook: string, lines: PdfLine[]): Note[] {
  const body = median(lines.filter((line) => line.text !== "").map((line) => line.height));
  const isHeading = (line: PdfLine) => body > 0 && !line.mono && line.height >= body * 1.25 && line.text.length <= 80 && !line.text.endsWith("?");
  const notes: Note[] = [];
  let book = fileBook;
  let question: string | null = null;
  let answer: PdfLine[] = [];
  const flush = () => {
    if (question !== null) notes.push({ book, question, answer: toBlocks(answerText(answer)) });
    question = null;
    answer = [];
  };
  for (const line of lines) {
    if (line.text === "") {
      answer.push(line);
    } else if (isHeading(line)) {
      flush();
      book = line.text.replace(/[:：]\s*$/, "").trim() || fileBook;
    } else if (!line.mono && line.text.endsWith("?")) {
      const wrapped = wrappedStart(answer, line, question !== null);
      const first = answer.splice(answer.length - wrapped, wrapped).map((one) => one.text);
      flush();
      question = clean([...first, line.text].join(" "));
    } else {
      answer.push(line);
    }
  }
  flush();
  // A line of only punctuation ("?") is not a question.
  return notes.filter((note) => /[\p{L}\p{N}]/u.test(note.question));
}

/** Why pdf.js refused a file, in words for the person who chose it. */
function reason(error: unknown): string {
  const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name: unknown }).name) : "";
  if (name === "PasswordException") return "This PDF is password protected, so it cannot be read.";
  if (name === "InvalidPDFException") return "This is not a PDF that can be read.";
  return "This PDF could not be read.";
}

/**
 * Reads a PDF's text in this browser and makes notes of it. pdf.js (a large library) is loaded here, only when a PDF is
 * chosen. Never throws: whatever goes wrong comes back as a problem to show.
 */
export async function readPdfNotes(fileName: string, data: ArrayBuffer): Promise<Parsed> {
  let read: { lines: PdfLine[]; pages: number };
  try {
    const { readPdfLines } = await import("./pdfRead");
    read = await readPdfLines(data, MAX_PDF_PAGES);
  } catch (error) {
    return { notes: [], skipped: 0, problem: reason(error) };
  }
  if (!read.lines.some((line) => line.text !== "")) {
    return { notes: [], skipped: 0, problem: "This PDF has no text to read. Scanned pages, which are pictures of text, cannot be read." };
  }
  const notes = notesFromPdfLines(bookOf(fileName), read.lines);
  if (notes.length === 0) return { notes, skipped: 0, problem: "No questions found. In a PDF, a question is a line that ends with a question mark." };
  const warning = read.pages > MAX_PDF_PAGES ? `Only the first ${MAX_PDF_PAGES} of ${read.pages} pages were read.` : undefined;
  return warning ? { notes, skipped: 0, warning } : { notes, skipped: 0 };
}
