/**
 * The notes page (/interview-qa): notes the visitor adds as files, read in their own browser and kept in its storage.
 *
 * Nothing here is sent anywhere, and nothing on this page is written by the site: the questions and answers are whatever
 * the files hold. Notes are data, so they are only ever drawn as text (pages/NotesPage.tsx); they are never turned into
 * markup. This file reads them (Markdown or text by headings, or JSON), keeps them in localStorage and finds them again.
 */
export const NOTES_PATH = "/interview-qa";

/** The largest file the page reads, in bytes. */
export const MAX_FILE_BYTES = 500_000;
/** The most it keeps, in characters of JSON: well under the 5 MB most browsers give a site. */
export const MAX_STORED_CHARS = 2_000_000;

const STORAGE_KEY = "interview-notes.v1";

export interface Block {
  /** Text keeps its line breaks; code is a fenced block, kept as written. */
  kind: "text" | "code";
  text: string;
}

export interface Note {
  book: string;
  question: string;
  answer: Block[];
}

/** The notes of one file; adding a file of the same name again replaces it. */
export interface NotesFile {
  name: string;
  notes: Note[];
}

export interface Parsed {
  notes: Note[];
  /** JSON entries that had no question and were left out. */
  skipped: number;
  /** Why nothing was read, in words for the person who chose the file. */
  problem?: string;
  /** Something that was read only in part, in words for the person who chose the file. */
  warning?: string;
}

/** "1 note", "2 notes". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/;

function normalise(source: string): string {
  return source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

/** Which lines are fence lines, which are inside a fence and which are ordinary text; an unclosed fence runs to the end. */
function kinds(lines: string[]): ("text" | "fence" | "code")[] {
  const out: ("text" | "fence" | "code")[] = [];
  let open: string | null = null;
  for (const line of lines) {
    const found = FENCE.exec(line);
    const mark = found?.[1] ?? "";
    if (open === null) {
      if (found) {
        open = mark;
        out.push("fence");
      } else out.push("text");
    } else if (found && mark.startsWith(open[0] ?? "") && mark.length >= open.length && (found[2] ?? "").trim() === "") {
      open = null;
      out.push("fence");
    } else out.push("code");
  }
  return out;
}

/** An answer as paragraphs and code blocks: blank lines end a paragraph, a fence starts and ends a code block. */
export function toBlocks(source: string): Block[] {
  const lines = normalise(source).split("\n");
  const kind = kinds(lines);
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let code: string[] = [];
  let inCode = false;
  const endParagraph = () => {
    const text = paragraph.join("\n").trim();
    if (text) blocks.push({ kind: "text", text });
    paragraph = [];
  };
  const endCode = () => {
    if (code.length > 0) blocks.push({ kind: "code", text: code.join("\n") });
    code = [];
  };
  lines.forEach((line, at) => {
    if (kind[at] === "fence") {
      if (inCode) endCode();
      else endParagraph();
      inCode = !inCode;
    } else if (kind[at] === "code") code.push(line);
    else if (line.trim() === "") endParagraph();
    else paragraph.push(line);
  });
  if (inCode) endCode();
  endParagraph();
  return blocks;
}

/** The name of the book a file is, when its notes do not say: "linux-networking.md" is "Linux networking". */
export function bookOf(fileName: string): string {
  const base = fileName.replace(/\.[^./\\]*$/, "").replace(/[-_\s]+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "Notes";
}

/**
 * Headings are the questions. The question level is the shallowest heading below the first level (so "##" in a file that
 * also has a "#" title), or the first level when that is all there is. Deeper headings stay inside the answer, and
 * headings above the question level name the book for the questions that follow.
 */
function fromMarkdown(fileBook: string, source: string): Note[] {
  const lines = normalise(source).split("\n");
  const kind = kinds(lines);
  const marks: { at: number; level: number; title: string }[] = [];
  lines.forEach((line, at) => {
    if (kind[at] !== "text") return;
    const found = HEADING.exec(line);
    if (found) marks.push({ at, level: (found[1] ?? "").length, title: (found[2] ?? "").trim() });
  });
  const deep = marks.map((mark) => mark.level).filter((level) => level >= 2);
  const questionLevel = deep.length > 0 ? Math.min(...deep) : 1;
  const edges = marks.filter((mark) => mark.level <= questionLevel);
  const notes: Note[] = [];
  let book = fileBook;
  edges.forEach((mark, index) => {
    if (mark.level < questionLevel) {
      book = mark.title;
      return;
    }
    const end = edges[index + 1]?.at ?? lines.length;
    notes.push({ book, question: mark.title, answer: toBlocks(lines.slice(mark.at + 1, end).join("\n")) });
  });
  return notes;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.filter((part): part is string => typeof part === "string").join("\n\n");
  return "";
}

function fromJson(fileBook: string, source: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(normalise(source));
  } catch {
    return { notes: [], skipped: 0, problem: "This is not valid JSON." };
  }
  if (!Array.isArray(data)) return { notes: [], skipped: 0, problem: 'Expected a list of objects, each with a "question".' };
  const notes: Note[] = [];
  let skipped = 0;
  for (const item of data) {
    const question = isRecord(item) && typeof item.question === "string" ? item.question.trim() : "";
    if (!isRecord(item) || !question) {
      skipped += 1;
      continue;
    }
    const book = typeof item.book === "string" && item.book.trim() ? item.book.trim() : fileBook;
    notes.push({ book, question, answer: toBlocks(textOf(item.answer)) });
  }
  return notes.length > 0 ? { notes, skipped } : { notes, skipped, problem: 'None of the entries has a "question".' };
}

/** Reads one file's text by its name's ending: .md, .markdown and .txt by headings, .json as a list. */
export function parseNotes(fileName: string, source: string): Parsed {
  const ending = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase();
  const fileBook = bookOf(fileName);
  if (ending === "json") return fromJson(fileBook, source);
  if (ending !== "md" && ending !== "markdown" && ending !== "txt") {
    return { notes: [], skipped: 0, problem: "Only .md, .markdown, .txt, .json and .pdf files can be read." };
  }
  const notes = fromMarkdown(fileBook, source);
  return notes.length > 0 ? { notes, skipped: 0 } : { notes, skipped: 0, problem: "No questions found. Start each question with a ## heading." };
}

/** A file added to the ones already loaded: the same name replaces it where it was, a new name goes last. */
export function withFile(files: NotesFile[], file: NotesFile): NotesFile[] {
  const at = files.findIndex((one) => one.name === file.name);
  return at < 0 ? [...files, file] : files.map((one, index) => (index === at ? file : one));
}

export interface Listed {
  note: Note;
  /** Where it came from, so two notes with the same words stay two. */
  key: string;
}

export function listNotes(files: NotesFile[]): Listed[] {
  return files.flatMap((file, at) => file.notes.map((note, index) => ({ note, key: `${at}-${index}` })));
}

/** The books in the order their first note was added. */
export function bookNames(listed: Listed[]): string[] {
  return [...new Set(listed.map(({ note }) => note.book))];
}

/** A note matches when every word typed is somewhere in its book, question or answer; no words match everything. */
export function matches(note: Note, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = `${note.book} ${note.question} ${note.answer.map((block) => block.text).join(" ")}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

/** The shelf's headings: one for each file, with the books it holds and how many of its notes each has. */
export function shelfGroups(files: NotesFile[]): { label: string; books: { name: string; count: number }[] }[] {
  return files.map((file) => {
    const counts = new Map<string, number>();
    for (const note of file.notes) counts.set(note.book, (counts.get(note.book) ?? 0) + 1);
    return { label: file.name, books: [...counts].map(([name, count]) => ({ name, count })) };
  });
}

export function groupByBook(listed: Listed[]): { book: string; listed: Listed[] }[] {
  return bookNames(listed).map((book) => ({ book, listed: listed.filter(({ note }) => note.book === book) }));
}

function isBlock(value: unknown): value is Block {
  return isRecord(value) && (value.kind === "text" || value.kind === "code") && typeof value.text === "string";
}

function isNote(value: unknown): value is Note {
  return isRecord(value) && typeof value.book === "string" && typeof value.question === "string" && Array.isArray(value.answer) && value.answer.every(isBlock);
}

function isFile(value: unknown): value is NotesFile {
  return isRecord(value) && typeof value.name === "string" && Array.isArray(value.notes) && value.notes.every(isNote);
}

/** The browser's storage, or nothing where it is switched off (some private windows throw on the first touch). */
export function getStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** What was kept earlier. Stored text is data like any other: anything that is not the exact shape written here is ignored. */
export function loadFiles(storage: Pick<Storage, "getItem"> | null): NotesFile[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) && data.every(isFile) ? data : [];
  } catch {
    return [];
  }
}

/** "too-big" keeps nothing and changes nothing; "refused" is a browser that would not store it (full or switched off). */
export type SaveResult = "saved" | "too-big" | "refused";

export function saveFiles(storage: Pick<Storage, "setItem" | "removeItem"> | null, files: NotesFile[]): SaveResult {
  if (!storage) return "refused";
  const json = JSON.stringify(files);
  if (json.length > MAX_STORED_CHARS) return "too-big";
  try {
    if (files.length === 0) storage.removeItem(STORAGE_KEY);
    else storage.setItem(STORAGE_KEY, json);
    return "saved";
  } catch {
    return "refused";
  }
}
