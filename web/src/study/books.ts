/**
 * The study questions: sixteen books of interview questions in three groups. The groups and counts are plain data of the page
 * (data/shelves.json, data/companies.json); the rows of each book are not: they are files on the server (app/study_data/books/<slug>.json)
 * that it sends to a signed-in visitor when a book is opened or searched (remote.ts), so neither the home page nor the rest of the site
 * carries them, and nobody who has not signed in can read them.
 *
 * Each row is [question, level, companies, more]: the companies the question was reported at, by name, and how many more
 * there were. The answers are separate files, one entry per row in the same order (answers.ts), fetched only when an answer is
 * opened or a book is read.
 */
import companies from "./data/companies.json";
import shelves from "./data/shelves.json";
import { fetchGated, keepUnlessKept, remember } from "@/account/gated";
import { PROGRESS_PATH, STUDY_PATH } from "./routes";

export { STUDY_PATH };

export type Level = "beginner" | "intermediate" | "advanced";
export const LEVELS: readonly Level[] = ["beginner", "intermediate", "advanced"];

export interface Book {
  slug: string;
  title: string;
  count: number;
}

export interface Shelf {
  name: string;
  tone: string;
  blurb: string;
  books: Book[];
}

export type RawRow = [question: string, level: Level | "", companies: string[], more: number];

export interface Row {
  /** The question's place in its book, from 1: its address inside the book. */
  n: number;
  title: string;
  level: Level | null;
  companies: string[];
  more: number;
}

export const SHELVES: Shelf[] = shelves;
export const BOOKS: (Book & { shelf: string })[] = SHELVES.flatMap((shelf) => shelf.books.map((book) => ({ ...book, shelf: shelf.name })));

/** The companies the questions name, with how many questions name each: a file of its own so the shelves can offer them without loading the rows. Held equal to the rows by books.test.ts. */
export const COMPANIES: readonly { name: string; count: number }[] = (companies as [string, number][]).map(([name, count]) => ({ name, count }));

/** The thickness in pixels of a book's page edge on the shelf: thicker for a book with more questions. */
export const spineOf = (count: number) => Math.round(9 + count / 34);

/** Held equal to the data by books.test.ts, so the page can say them without loading 280 KB of rows. */
export const TOTALS = { questions: 2530, books: 16, companies: 85, tagged: 2169, diagrams: 1780 } as const;

export const bookPath = (slug: string) => `${STUDY_PATH}/${slug}`;

export function bookBySlug(slug: string) {
  return BOOKS.find((book) => book.slug === slug);
}

/** The book an address names, such as /study/linux, or nothing. */
export function bookOfPath(path: string) {
  const match = /^\/study\/([a-z0-9-]+)$/.exec(path);
  return match ? bookBySlug(match[1] as string) : undefined;
}

/** A book's reader, /study/linux/book, optionally opened at one question (?q=12, the question's number in the book). */
export const bookReaderPath = (slug: string, n?: number) => `${bookPath(slug)}/book${n ? `?q=${n}` : ""}`;

/** The book whose reader an address names, such as /study/linux/book, or nothing. The reader is a page of its own, not one of the study pages. */
export function readerOfPath(path: string) {
  const match = /^\/study\/([a-z0-9-]+)\/book$/.exec(path);
  return match ? bookBySlug(match[1] as string) : undefined;
}

/** Whether an address is one of the study pages (the books, the study index and progress), which load as one lazy part. */
export function isStudyRoute(path: string): boolean {
  return path === STUDY_PATH || path === PROGRESS_PATH || bookOfPath(path) !== undefined;
}

export function toRows(raw: RawRow[]): Row[] {
  return raw.map(([title, level, companies, more], index) => ({ n: index + 1, title, level: level || null, companies, more }));
}

/** The rows of one book, fetched when asked for and once however many pages ask. */
export function loadBook(slug: string): Promise<Row[]> {
  if (!bookBySlug(slug)) return Promise.reject(new Error(`There is no book called ${slug}.`));
  return remember(`books:${slug}`, async () => toRows(await fetchGated<RawRow[]>(`/api/study/books/${encodeURIComponent(slug)}`)));
}

/** Every book's rows, for the search: one request for all of them, which also answers the books asked for one at a time afterwards. */
export async function loadAllBooks(): Promise<Record<string, Row[]>> {
  const raw = await fetchGated<Record<string, RawRow[]>>("/api/study/books");
  const all: Record<string, Row[]> = {};
  for (const book of BOOKS) {
    const rows = raw[book.slug];
    if (!Array.isArray(rows)) throw new Error(`The rows of ${book.slug} were not sent.`);
    all[book.slug] = toRows(rows);
    keepUnlessKept(`books:${book.slug}`, all[book.slug]);
  }
  return all;
}

/** The rows of one level, one company by its exact name, and with all of the words in the question or in a company's name; each filter is off when empty. */
export function filterRows(rows: Row[], level: Level | "all", words: string[], company = ""): Row[] {
  return rows.filter((row) => {
    if (level !== "all" && row.level !== level) return false;
    if (company && !row.companies.includes(company)) return false;
    const text = `${row.title} ${row.companies.join(" ")}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export const wordsOf = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);

export const levelLabel = (level: Level) => level.charAt(0).toUpperCase() + level.slice(1);

/** The filters the shelves page and a book's list share in the address: ?company=Amazon&level=intermediate. Anything that is not a name or level in the data is dropped. */
export function filtersOfSearch(search: string): { company: string; level: Level | "" } {
  const params = new URLSearchParams(search);
  const company = params.get("company") ?? "";
  const level = params.get("level") ?? "";
  return {
    company: COMPANIES.some((one) => one.name === company) ? company : "",
    level: (LEVELS as readonly string[]).includes(level) ? (level as Level) : "",
  };
}

/** The same filters as the query that carries them to a book's list: "" or "?company=Amazon&level=intermediate". */
export function searchOfFilters(filters: { company: string; level: Level | "" }): string {
  const params = new URLSearchParams();
  if (filters.company) params.set("company", filters.company);
  if (filters.level) params.set("level", filters.level);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** How many of each book's questions have the company and the level, by the book's slug. */
export function matchCounts(all: Record<string, Row[]>, filters: { company: string; level: Level | "" }): Record<string, number> {
  return Object.fromEntries(Object.entries(all).map(([slug, rows]) => [slug, filterRows(rows, filters.level || "all", [], filters.company).length]));
}
