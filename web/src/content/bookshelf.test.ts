import { describe, expect, it } from "vitest";
import { BOOK_SHELVES, bookById, bookCount, bookOfReadPath, bookReadPath } from "./bookshelf";

const books = BOOK_SHELVES.flatMap((shelf) => shelf.books);

describe("the books on the Books page", () => {
  it("names each book and how big it is, and its author wherever the file names one", () => {
    expect(books.length).toBeGreaterThan(0);
    expect(bookCount()).toBe(books.length);
    for (const book of books) {
      expect(book.title.trim(), book.id).not.toBe("");
      if (book.author !== undefined) expect(book.author.trim(), book.id).not.toBe("");
      expect(["pdf", "image"], book.id).toContain(book.kind);
      expect(book.pages, book.id).toBeGreaterThan(0);
      expect(book.bytes, book.id).toBeGreaterThan(0);
    }
  });

  it("serves every book from the assets directory as one flat file name (the Python app's /assets route takes no folders), of the kind it says", () => {
    for (const book of books) expect(book.file, book.id).toMatch(book.kind === "pdf" ? /^\/assets\/book-[a-z0-9-]+\.pdf$/ : /^\/assets\/book-[a-z0-9-]+\.jpg$/);
    for (const book of books.filter((each) => each.kind === "image")) expect(book.pages).toBe(1);
  });

  it("gives every book and every file its own name, and every shelf its own", () => {
    expect(new Set(books.map((book) => book.id)).size).toBe(books.length);
    expect(new Set(books.map((book) => book.file)).size).toBe(books.length);
    expect(new Set(BOOK_SHELVES.map((shelf) => shelf.name)).size).toBe(BOOK_SHELVES.length);
    for (const shelf of BOOK_SHELVES) expect(shelf.books.length, shelf.name).toBeGreaterThan(0);
  });

  it("reads each book at /books/<id>, and finds the book again from that address, and from nothing else", () => {
    for (const book of books) {
      expect(bookReadPath(book.id)).toBe(`/books/${book.id}`);
      expect(bookOfReadPath(bookReadPath(book.id))?.book).toBe(book);
      expect(bookById(book.id)?.shelf.books).toContain(book);
    }
    for (const path of ["/books", "/books/notebook", "/books/not-a-book", "/books/complete-notes/", "/study/complete-notes", "/books/complete-notes/book"]) {
      expect(bookOfReadPath(path), path).toBeUndefined();
    }
    expect(bookById("notebook")).toBeUndefined();
  });
});
