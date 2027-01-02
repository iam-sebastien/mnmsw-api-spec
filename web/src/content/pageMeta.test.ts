import brand from "@/brand/brand.json";
import { fillBrand } from "@/brand/brandHtml";
import { pageTitle } from "@/brand/brand";
import { afterEach, describe, expect, it, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { INTERVIEW_PATH } from "./interview";
import { BOOKS_PATH } from "./books";
import { SKILLS_PATH } from "./skills";
import { NOTEBOOK_PATH } from "./notebook";
import { SIGN_IN_PATH, SIGN_UP_PATH } from "@/account/links";
import { HOME_META, NOT_FOUND_META, pageMeta } from "./pageMeta";
import { ROUTE_ALIASES, resolveRoute } from "./routeAliases";
import { routeTitles, servedRoutes } from "./routeMeta";
import { WALKTHROUGH_PATH } from "./walkthrough";
import { BOOK_SHELVES, bookReadPath } from "./bookshelf";
import { BOOKS, bookPath, bookReaderPath } from "@/study/books";
import { PROGRESS_PATH, STUDY_PATH } from "@/study/routes";

/** Every address the app renders a page for, after aliases are resolved (App.tsx). "/walkthrough" is not one until it has screenshots. */
const ROUTES = [
  "/", "/about", SKILLS_PATH, "/environment", "/dashboard",
  INTERVIEW_PATH, BOOKS_PATH, NOTEBOOK_PATH, SIGN_IN_PATH, SIGN_UP_PATH,
  STUDY_PATH, PROGRESS_PATH, ...BOOKS.map((book) => bookPath(book.slug)), ...BOOKS.map((book) => bookReaderPath(book.slug)),
  ...BOOK_SHELVES.flatMap((shelf) => shelf.books.map((book) => bookReadPath(book.id))),
];

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("page titles and descriptions", () => {
  it("gives every page its own title, so two tabs or two bookmarks are never alike", () => {
    const titles = ROUTES.map((path) => pageMeta(path).title);
    expect(new Set(titles).size).toBe(ROUTES.length);
    for (const title of titles) expect(title.length, title).toBeLessThanOrEqual(60);
  });

  it("gives every page a description of one or two sentences that fits a search result", () => {
    for (const path of ROUTES) {
      const { description } = pageMeta(path);
      expect(description.length, path).toBeGreaterThan(30);
      expect(description.length, path).toBeLessThanOrEqual(160);
      expect(description, path).toMatch(/^[A-Z]/);
      expect(description, path).toMatch(/[.]$/);
    }
  });

  it("has no page of its own for the addresses that were deleted: the tab says not found", () => {
    for (const path of ["/live", "/kubernetes", "/ci-cd", "/devsecops", "/observability", "/search", "/kubernetes/restore-drill", "/learn/kubernetes-services", "/security", "/ci-cd/run", "/devsecops/admission", "/kubernetes/inventory", "/interview-qa", "/architecture", "/flow", "/work", "/projects", "/docs"]) {
      expect(pageMeta(path), path).toBe(NOT_FOUND_META);
    }
  });

  it("writes every inner page's title as its own name, then the site's, and the name is the one in brand.json", () => {
    for (const path of ROUTES.filter((route) => route !== "/")) {
      const { title } = pageMeta(path);
      expect(title.endsWith(` · ${brand.name}`), path).toBe(true);
      expect(title.length, path).toBeGreaterThan(` · ${brand.name}`.length);
      expect(title, path).not.toMatch(/ \| /);
    }
    expect(pageMeta("/").title).toBe(`${brand.name} | ${brand.tagline}`);
    expect(pageMeta("/nothing-here").title).toBe(`Page not found · ${brand.name}`);
    // The exact string the owner chose, so a rename of brand.json cannot slip through unnoticed.
    expect(pageMeta("/nothing-here").title).toBe("Page not found · bashdojo");
    expect(pageMeta("/skills").title).toBe("Skills · bashdojo");
    expect(pageMeta("/").title).toBe("bashdojo | A homelab run like production");
  });

  it("names every address that is not a page as not found, with the title of the page that is drawn there", () => {
    // /walkthrough has no page until it has screenshots (content/walkthrough.ts), so App.tsx draws "not found" there and the tab says so.
    for (const path of ["/nothing-here", "/walkthrough", "/study/not-a-book", "/study/linux/nope", "/books/Not-A-Book", "/books/a/b", "/learn/nothing"]) {
      expect(pageMeta(path), path).toBe(NOT_FOUND_META);
      expect(pageMeta(path).title, path).toBe(pageTitle("Page not found"));
    }
    expect(pageMeta(WALKTHROUGH_PATH).title).not.toBe(pageTitle("Inside the consoles"));
  });

  it("titles a book added from the site with the page it is, since only the library knows its name", () => {
    // The reader's address is the book's id; the tab says "Book" until the reader has the book (and a private book's name is never in the page's title).
    expect(pageMeta("/books/a-handout-added-later").title).toBe(pageTitle("Book"));
    expect(pageMeta("/books/a-handout-added-later")).not.toBe(NOT_FOUND_META);
    expect(pageMeta("/books/notebook").title).not.toBe(pageTitle("Book"));
  });

  it("calls the private dashboard not found in a saved copy, where App.tsx draws not found at that address", () => {
    expect(pageMeta("/dashboard").title).toBe(pageTitle("Operations"));
    vi.stubEnv("MODE", "snapshot");
    expect(pageMeta("/dashboard")).toBe(NOT_FOUND_META);
  });

  it("never claims what the site does not have, and never names a private address", () => {
    for (const path of [...ROUTES, "/nothing-here"]) {
      const { title, description } = pageMeta(path);
      for (const text of [title, description]) {
        expect(text, path).not.toMatch(/case stud|testimonial|award|years of experience|benchmark/i);
        expect(text, path).not.toMatch(/\.lab\.internal|\.ts\.net|\.svc|10\.10\.|https?:\/\//i);
      }
    }
  });

  it("matches the title and description that web/index.html serves to visitors and crawlers that never run the script", () => {
    const served = fillBrand(indexHtml, "/ui/");
    const description = /<meta name="description" content="([^"]*)"/.exec(served)?.[1];
    const title = /<title>([^<]*)<\/title>/.exec(served)?.[1];
    expect(description).toBe(HOME_META.description);
    expect(title).toBe(HOME_META.title);
  });
});

describe("the table the server titles its pages from", () => {
  it("has a title for every page and every older address, and for nothing else", () => {
    expect(new Set(servedRoutes().map(resolveRoute))).toEqual(new Set(ROUTES));
    for (const alias of Object.keys(ROUTE_ALIASES)) expect(servedRoutes(), alias).toContain(alias);
    expect(servedRoutes()).not.toContain(WALKTHROUGH_PATH);
    for (const [path, title] of Object.entries(routeTitles())) expect(title.trim().length, path).toBeGreaterThan(0);
  });

  it("gives an older address the title of the page that replaced it, and no two pages the same title", () => {
    const titles = routeTitles();
    for (const [alias, target] of Object.entries(ROUTE_ALIASES)) expect(titles[alias], alias).toBe(titles[target]);
    const ofPages = Object.entries(titles).filter(([path]) => !(path in ROUTE_ALIASES)).map(([, title]) => title);
    expect(new Set(ofPages).size).toBe(ofPages.length);
    expect(titles["/"]).toBe(HOME_META.title);
  });
});
