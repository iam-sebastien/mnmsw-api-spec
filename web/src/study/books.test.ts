import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import { BOOKS, COMPANIES, LEVELS, SHELVES, TOTALS, bookOfPath, bookPath, bookReaderPath, filterRows, filtersOfSearch, loadAllBooks, loadBook, matchCounts, readerOfPath, searchOfFilters, spineOf, wordsOf } from "./books";
import { PATHS, SKILLS } from "./paths";

beforeEach(() => {
  stubGatedServer();
});
afterEach(endGatedServer);

describe("the study books", () => {
  it("are sixteen, in three groups, with unique addresses", () => {
    expect(SHELVES.map((shelf) => shelf.name)).toEqual(["DevOps", "Cloud", "Managerial"]);
    expect(BOOKS).toHaveLength(TOTALS.books);
    expect(new Set(BOOKS.map((book) => book.slug)).size).toBe(BOOKS.length);
    for (const book of BOOKS) expect(book.slug, book.title).toMatch(/^[a-z0-9-]+$/);
  });

  it("count the questions the files hold, and the totals the page states are the data's", async () => {
    const all = await loadAllBooks();
    for (const book of BOOKS) expect(all[book.slug], book.slug).toHaveLength(book.count);
    const rows = Object.values(all).flat();
    expect(rows).toHaveLength(TOTALS.questions);
    expect(BOOKS.reduce((sum, book) => sum + book.count, 0)).toBe(TOTALS.questions);
    expect(rows.filter((row) => row.companies.length > 0)).toHaveLength(TOTALS.tagged);
    expect(new Set(rows.flatMap((row) => row.companies)).size).toBe(TOTALS.companies);
  });

  it("hold clean rows: a question, a known level or none, company names without markup, numbered from 1", async () => {
    const all = await loadAllBooks();
    for (const [slug, rows] of Object.entries(all)) {
      rows.forEach((row, index) => {
        expect(row.n, slug).toBe(index + 1);
        expect(row.title.trim(), slug).not.toBe("");
        if (row.level) expect(LEVELS, `${slug} ${row.n}`).toContain(row.level);
        for (const company of row.companies) expect(company, `${slug} ${row.n}`).not.toMatch(/&\w+;|<|>/);
        expect(row.more, `${slug} ${row.n}`).toBeGreaterThanOrEqual(0);
      });
    }
  });

  it("have a reader at their own address, which is not the address of the book's list", () => {
    expect(bookReaderPath("linux")).toBe("/study/linux/book");
    expect(bookReaderPath("linux", 12)).toBe("/study/linux/book?q=12");
    expect(readerOfPath("/study/linux/book")?.title).toBe("Linux");
    expect(readerOfPath("/study/nope/book")).toBeUndefined();
    expect(readerOfPath("/study/linux")).toBeUndefined();
    expect(readerOfPath("/study/linux/book/")).toBeUndefined();
  });

  it("refuse a book that does not exist, rather than showing an empty one", async () => {
    await expect(loadBook("not-a-book")).rejects.toThrow(/no book/);
  });

  it("are found by their address", () => {
    expect(bookPath("linux")).toBe("/study/linux");
    expect(bookOfPath("/study/linux")?.title).toBe("Linux");
    expect(bookOfPath("/study/nope")).toBeUndefined();
    expect(bookOfPath("/study/linux/book")).toBeUndefined();
    expect(bookOfPath("/study")).toBeUndefined();
  });

  it("filter by level and by words in the question or a company's name", async () => {
    const rows = await loadBook("linux");
    expect(filterRows(rows, "all", [])).toHaveLength(rows.length);
    const advanced = filterRows(rows, "advanced", []);
    expect(advanced.every((row) => row.level === "advanced")).toBe(true);
    const byCompany = filterRows(rows, "all", wordsOf("ibm"));
    expect(byCompany.length).toBeGreaterThan(0);
    expect(byCompany.every((row) => /ibm/i.test(`${row.title} ${row.companies.join(" ")}`))).toBe(true);
    expect(filterRows(rows, "all", wordsOf("zzzz-nothing"))).toEqual([]);
  });
});

describe("the filters the shelves page offers", () => {
  it("list every company the rows name, with how many questions name each, in name order", async () => {
    const rows = Object.values(await loadAllBooks()).flat();
    const counted = new Map<string, number>();
    for (const row of rows) for (const name of new Set(row.companies)) counted.set(name, (counted.get(name) ?? 0) + 1);
    expect(COMPANIES).toHaveLength(TOTALS.companies);
    expect(Object.fromEntries(COMPANIES.map((one) => [one.name, one.count]))).toEqual(Object.fromEntries(counted));
    const names = COMPANIES.map((one) => one.name);
    expect(names).toEqual([...names].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()) || a.localeCompare(b)));
  });

  it("filter by a company's exact name, so a word in a title does not count", async () => {
    const rows = await loadBook("kubernetes");
    const amazon = filterRows(rows, "all", [], "Amazon");
    expect(amazon.length).toBeGreaterThan(0);
    expect(amazon.every((row) => row.companies.includes("Amazon"))).toBe(true);
    expect(filterRows(rows, "all", [], "Amaz")).toEqual([]);
    expect(filterRows(rows, "advanced", [], "Amazon").every((row) => row.level === "advanced")).toBe(true);
  });

  it("count each book's matches from the same rows, and add up to the company's count", async () => {
    const all = await loadAllBooks();
    const counts = matchCounts(all, { company: "Amazon", level: "" });
    expect(Object.keys(counts).sort()).toEqual(BOOKS.map((book) => book.slug).sort());
    expect(Object.values(counts).reduce((sum, n) => sum + n, 0)).toBe(COMPANIES.find((one) => one.name === "Amazon")?.count);
    const levels = LEVELS.map((level) => Object.values(matchCounts(all, { company: "", level })).reduce((sum, n) => sum + n, 0));
    expect(levels.reduce((sum, n) => sum + n, 0)).toBe(TOTALS.questions);
  });

  it("read and write the address's filters, dropping anything that is not a company or level in the data", () => {
    expect(filtersOfSearch("?company=Amazon&level=advanced")).toEqual({ company: "Amazon", level: "advanced" });
    expect(filtersOfSearch("?company=Nobody%20Inc&level=expert")).toEqual({ company: "", level: "" });
    expect(filtersOfSearch("?company=%3Cscript%3E")).toEqual({ company: "", level: "" });
    expect(filtersOfSearch("")).toEqual({ company: "", level: "" });
    expect(searchOfFilters({ company: "Capgemini", level: "intermediate" })).toBe("?company=Capgemini&level=intermediate");
    expect(searchOfFilters({ company: "", level: "" })).toBe("");
    expect(filtersOfSearch(searchOfFilters({ company: "Blue Yonder", level: "beginner" }))).toEqual({ company: "Blue Yonder", level: "beginner" });
  });

  it("give a book a page edge that grows with its questions", () => {
    expect([7, 29, 51, 85, 107, 220, 323, 417, 585].map(spineOf)).toEqual([9, 10, 11, 12, 12, 15, 19, 21, 26]);
  });
});

describe("the learning paths", () => {
  it("are sixteen, each with four skills to tick, and point only at books that exist", () => {
    expect(PATHS).toHaveLength(16);
    expect(new Set(PATHS.map((path) => path.id)).size).toBe(16);
    expect(SKILLS.map((skill) => skill.key)).toEqual(["understand", "explain", "implement", "troubleshoot"]);
    for (const path of PATHS) if (path.book) expect(BOOKS.map((book) => book.slug), path.id).toContain(path.book);
  });
});
