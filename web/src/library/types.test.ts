import { describe, expect, it } from "vitest";
import { book, shelfOf, viewOf } from "./fixtures";
import { countBooks, findBook, parseBook, parseLibrary } from "./types";

describe("the library's answers", () => {
  it("accepts a book as the API sends it, with or without an author", () => {
    expect(parseBook(book("a-book"))).toEqual(book("a-book"));
    expect(parseBook(book("a-book", { author: "An Author" }))?.author).toBe("An Author");
    expect(parseBook({ ...book("a-book"), added: undefined })?.added).toBe("");
  });

  it("refuses a book whose address is not the library's own for that id, so no other file is ever fetched", () => {
    for (const file of ["https://elsewhere.example/a.pdf", "/assets/a.pdf", "/api/library/files/other", "//elsewhere/api/library/files/a-book"]) {
      expect(parseBook({ ...book("a-book"), file }), file).toBeNull();
    }
  });

  it("refuses ids, kinds, counts and visibilities the server never sends", () => {
    const bad: Array<Record<string, unknown>> = [
      { id: "Has Caps" }, { id: "../up" }, { id: "" }, { title: "" }, { title: 5 }, { kind: "video" }, { pages: 0 }, { pages: 1.5 },
      { pages: "3" }, { bytes: -1 }, { bytes: 2 ** 40 }, { visibility: "everyone" }, { author: "" }, { author: 3 },
    ];
    for (const over of bad) expect(parseBook({ ...book("a-book"), ...over }), JSON.stringify(over)).toBeNull();
    for (const value of [null, "x", 3, [], undefined]) expect(parseBook(value)).toBeNull();
  });

  it("parses a whole shelf answer and refuses one with anything wrong in it", () => {
    const view = viewOf([shelfOf("Kubernetes", [book("a"), book("b")], "Clusters."), shelfOf("Linux", [book("c")])], true);
    expect(parseLibrary(view)).toEqual(view);
    expect(parseLibrary({ ...view, editor: "yes" })).toBeNull();
    expect(parseLibrary({ ...view, shelves: "none" })).toBeNull();
    expect(parseLibrary({ editor: false, shelves: [{ name: "", blurb: "", books: [] }] })).toBeNull();
    expect(parseLibrary({ editor: false, shelves: [{ name: "S", blurb: "", books: [{ ...book("a"), file: "/x" }] }] })).toBeNull();
    expect(parseLibrary("<html>")).toBeNull();
  });

  it("finds a book with its shelf, and counts them", () => {
    const view = viewOf([shelfOf("Kubernetes", [book("a")]), shelfOf("Linux", [book("b"), book("c")])]);
    expect(findBook(view, "c")).toEqual({ book: book("c"), shelf: "Linux" });
    expect(findBook(view, "zzz")).toBeUndefined();
    expect(countBooks(view)).toBe(3);
  });
});
