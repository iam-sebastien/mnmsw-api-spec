import type { ShelfBook } from "@/content/bookshelf";

/** A book of the live library (/api/library/shelf): a shelf book with who may read it. */
export type Visibility = "public" | "private";
export interface LibraryBook extends ShelfBook {
  visibility: Visibility;
  /** When it was added (an ISO time), or empty. */
  added: string;
}
export interface LibraryShelf {
  name: string;
  blurb: string;
  books: LibraryBook[];
}
export interface LibraryView {
  /** True when the request carried the token of someone who may add, change and delete books. */
  editor: boolean;
  shelves: LibraryShelf[];
}

export const MAX_BOOK_BYTES = 100 * 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max;
const isCount = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/**
 * One book as the API sends it, or null. The file address must be the library's own address for that id: whatever the server
 * says, this page never fetches a book from anywhere else.
 */
export function parseBook(value: unknown): LibraryBook | null {
  if (!isRecord(value)) return null;
  const { id, title, kind, author, file, pages, bytes, visibility, added } = value;
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return null;
  if (!isText(title, 200) || (kind !== "pdf" && kind !== "image") || file !== `/api/library/files/${id}`) return null;
  if (!isCount(pages, 1, 20_000) || !isCount(bytes, 0, 1024 ** 3)) return null;
  if (visibility !== "public" && visibility !== "private") return null;
  if (author !== undefined && !isText(author, 200)) return null;
  return { id, title, kind, ...(author === undefined ? {} : { author }), file, pages, bytes, visibility, added: typeof added === "string" ? added : "" };
}

/** The whole shelf answer, or null when any part of it is not what the API sends. */
export function parseLibrary(value: unknown): LibraryView | null {
  if (!isRecord(value) || typeof value.editor !== "boolean" || !Array.isArray(value.shelves)) return null;
  const shelves: LibraryShelf[] = [];
  for (const raw of value.shelves) {
    if (!isRecord(raw) || !isText(raw.name, 100) || typeof raw.blurb !== "string" || !Array.isArray(raw.books)) return null;
    const books: LibraryBook[] = [];
    for (const item of raw.books) {
      const book = parseBook(item);
      if (!book) return null;
      books.push(book);
    }
    shelves.push({ name: raw.name, blurb: raw.blurb, books });
  }
  return { editor: value.editor, shelves };
}

/** A book and its shelf, by id, in a shelf answer. */
export function findBook(view: LibraryView, id: string): { book: LibraryBook; shelf: string } | undefined {
  for (const shelf of view.shelves) {
    const book = shelf.books.find((one) => one.id === id);
    if (book) return { book, shelf: shelf.name };
  }
  return undefined;
}

export const countBooks = (view: LibraryView): number => view.shelves.reduce((sum, shelf) => sum + shelf.books.length, 0);
