import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShelfBook } from "@/content/bookshelf";
import { PagesReader } from "./PagesReader";
import { cachedRenders, type PageSource } from "./pageSource";

const book = (over: Partial<ShelfBook> = {}): ShelfBook => ({ id: "test-book", title: "Test Notes", kind: "pdf", author: "A. Author", file: "/assets/book-test.pdf", pages: 13, bytes: 2_000_000, ...over });

/** A source that draws blank canvases and says which pages it was asked for; `failing` pages are refused. */
function source(pages: number, ratio: number, failing: number[] = []): PageSource & { asked: number[] } {
  const asked: number[] = [];
  const { render, peek } = cachedRenders(async (number, width, height) => {
    asked.push(number);
    if (failing.includes(number)) throw new Error("no");
    return Object.assign(document.createElement("canvas"), { width, height });
  });
  return { pages, ratio, asked, render, peek, destroy: () => undefined };
}

const size = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
};
const key = (name: string, init: KeyboardEventInit = {}) => act(() => { fireEvent.keyDown(window, { key: name, ...init }); });
const bar = () => document.querySelector(".rdr-bar") as HTMLElement;
const open = (props: { source: PageSource; book?: ShelfBook }) => render(<PagesReader book={props.book ?? book()} shelf="Kubernetes" source={props.source} />);

/** A wide screen, where two pages open side by side; motion is allowed unless the system asks for less. */
const screens = (reduced: boolean) => vi.stubGlobal("matchMedia", (query: string) => ({
  matches: query.includes("min-width") ? true : query.includes("reduced-motion") ? reduced : false,
  media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
}));

beforeEach(() => {
  window.localStorage.clear();
  screens(true);
  size(1400, 900);
  // A context that takes a drawing, so a page counts as drawn (the test setup's canvas refuses).
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, writable: true, value: () => ({ drawImage: () => undefined }) });
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, writable: true, value: () => null });
});

describe("PagesReader", () => {
  it("opens a portrait book as a spread, names it, and draws the two pages it shows and the two after", async () => {
    const pages = source(13, 0.707);
    open({ source: pages });

    expect(screen.getByRole("main", { name: "Test Notes, as a book" })).toBeInTheDocument();
    expect(bar()).toHaveTextContent("Pages 1–2 of 13");
    expect(bar()).toHaveTextContent("15%");
    expect(screen.getByRole("img", { name: "Test Notes, page 1 of 13" })).toBeInTheDocument();
    // Only the left page is for a screen reader: the right one is the next page of the same spread.
    expect(document.querySelectorAll(".rdr-page")).toHaveLength(2);
    expect(document.querySelector(".rdr-page--right")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: "Exit to the Books shelves" })).toHaveAttribute("href", "/books");
    expect(document.body.style.overflow).toBe("hidden");
    await waitFor(() => expect(pages.asked).toEqual(expect.arrayContaining([1, 2, 3, 4])));
    expect(pages.asked).not.toContain(5);
    expect(screen.queryByText("Drawing the page…")).toBeNull();
  });

  it("turns a spread at a time with the arrows and the keys, and stops at the first and last", async () => {
    open({ source: source(13, 0.707) });
    const previous = screen.getByRole("button", { name: "Previous page" });
    const next = screen.getByRole("button", { name: "Next page" });
    expect(previous).toBeDisabled();

    fireEvent.click(next);
    expect(bar()).toHaveTextContent("Pages 3–4 of 13");
    key("PageDown");
    expect(bar()).toHaveTextContent("Pages 5–6 of 13");
    key(" ", { shiftKey: true });
    expect(bar()).toHaveTextContent("Pages 3–4 of 13");
    key("End");
    // Thirteen pages: the last spread is the 13th alone, the right page blank paper.
    expect(bar()).toHaveTextContent("Page 13 of 13");
    expect(bar()).toHaveTextContent("100%");
    expect(next).toBeDisabled();
    expect(screen.getByRole("img", { name: "Test Notes, page 13 of 13" })).toBeInTheDocument();
    expect(document.querySelector(".rdr-page--right .rdr-blank")).not.toBeNull();
    key("ArrowRight");
    expect(bar()).toHaveTextContent("Page 13 of 13");
    key("Home");
    expect(bar()).toHaveTextContent("Pages 1–2 of 13");
    expect(previous).toBeDisabled();
    key("ArrowLeft");
    expect(bar()).toHaveTextContent("Pages 1–2 of 13");
  });

  it("reads slides, which are landscape, one page at a time, with the arrows at the page's sides on a wide screen", () => {
    open({ source: source(84, 1.7778), book: book({ pages: 84 }) });

    expect(document.querySelectorAll(".rdr-page")).toHaveLength(1);
    expect(document.querySelector(".rdr--one")).not.toBeNull();
    // A mouse can turn the page: the arrows stand either side of it, as they do for a spread, and the bottom pager is for small screens.
    const previous = screen.getByRole("button", { name: "Previous page" });
    const next = screen.getByRole("button", { name: "Next page" });
    expect(previous.closest(".rdr-desk")).not.toBeNull();
    expect(document.querySelector(".rdr-pager")).toBeNull();
    expect(previous).toBeDisabled();
    fireEvent.click(next);
    expect(bar()).toHaveTextContent("Page 2 of 84");
    expect(previous).not.toBeDisabled();
    fireEvent.click(previous);
    expect(bar()).toHaveTextContent("Page 1 of 84");
    key("ArrowRight");
    expect(bar()).toHaveTextContent("Page 2 of 84");
    key("End");
    expect(bar()).toHaveTextContent("Page 84 of 84");
    expect(next).toBeDisabled();
  });

  it("puts a pager under the page on a small screen, with the place in it, and no arrows at the sides", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced-motion"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    size(375, 812);
    open({ source: source(84, 1.7778), book: book({ pages: 84 }) });

    const pager = document.querySelector(".rdr-pager") as HTMLElement;
    expect(pager).toHaveTextContent("1 / 84");
    expect(document.querySelector(".rdr-arrow")).toBeNull();
    expect(within(pager).getByRole("button", { name: "Previous page" })).toBeDisabled();
    fireEvent.click(within(pager).getByRole("button", { name: "Next page" }));
    expect(pager).toHaveTextContent("2 / 84");
    key("End");
    expect(pager).toHaveTextContent("84 / 84");
  });

  it("reads a picture as a book of one page that has nowhere to turn", () => {
    open({ source: source(1, 0.8), book: book({ kind: "image", pages: 1, file: "/assets/book-test.jpg", author: undefined }) });

    expect(bar()).toHaveTextContent("Page 1 of 1");
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    const file = within(bar()).getByRole("link", { name: "Open the picture itself in a new tab" });
    expect(file).toHaveAttribute("href", "/assets/book-test.jpg");
    expect(file).toHaveAttribute("target", "_blank");
    expect(file).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("links to the PDF itself, in a tab of its own", () => {
    open({ source: source(13, 0.707) });

    const file = within(bar()).getByRole("link", { name: "Open the PDF itself in a new tab" });
    expect(file).toHaveAttribute("href", "/assets/book-test.pdf");
    expect(file).toHaveAttribute("target", "_blank");
    expect(file).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("keeps the place in this browser, opens on the page an address names, and ignores one that is not there", () => {
    const { unmount } = open({ source: source(13, 0.707) });
    key("ArrowRight");
    key("ArrowRight");
    expect(JSON.parse(window.localStorage.getItem("bashdojo:pages:test-book")!)).toEqual({ page: 4 });
    unmount();

    open({ source: source(13, 0.707) }).unmount();
    const again = open({ source: source(13, 0.707) });
    expect(bar()).toHaveTextContent("Pages 5–6 of 13");
    again.unmount();

    window.history.replaceState({}, "", "/books/test-book?p=9");
    const named = open({ source: source(13, 0.707) });
    expect(bar()).toHaveTextContent("Pages 9–10 of 13");
    named.unmount();

    window.history.replaceState({}, "", "/books/test-book?p=99");
    window.localStorage.setItem("bashdojo:pages:test-book", "not json");
    open({ source: source(13, 0.707) });
    expect(bar()).toHaveTextContent("Pages 1–2 of 13");
  });

  it("says when a page could not be drawn, and draws the rest", async () => {
    open({ source: source(13, 0.707, [2]) });

    expect(await screen.findByText("This page could not be drawn.")).toBeInTheDocument();
    expect(screen.queryByText("Drawing the page…")).toBeNull();
  });

  it("keeps the choice of Still page turns, and a page sound switch that is off until pressed", () => {
    open({ source: source(13, 0.707) });

    expect(screen.getByRole("button", { name: "Page sound" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Page turns" }));
    const group = screen.getByRole("group", { name: "Page turns" });
    expect(within(group).getByRole("button", { name: "Moving" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(group).getByRole("button", { name: "Still" }));
    expect(JSON.parse(window.localStorage.getItem("bashdojo:reader-prefs")!)).toMatchObject({ motion: "still" });
    key("Escape");
    expect(screen.queryByRole("group", { name: "Page turns" })).toBeNull();
  });
});

/** jsdom draws nothing, so these follow the leaf as elements, as the interview reader's tests do. */
describe("PagesReader page turns", () => {
  const gone = () => waitFor(() => expect(document.querySelector(".rdr-turns")).toBeNull(), { timeout: 3000 });
  const leaf = () => document.querySelector(".rdr-leaf");

  it("opens with the cover, which names the book and its maker and swings open onto the first spread", async () => {
    screens(false);
    open({ source: source(13, 0.707) });

    expect(leaf()).toHaveClass("rdr-leaf--next");
    expect(document.querySelector(".rdr-leaf__front .rdr-cover")).toHaveTextContent(/Kubernetes\s*Test Notes\s*A\. Author\s*13 pages · /);
    expect(document.querySelector(".rdr-turns")).toHaveAttribute("aria-hidden", "true");
    await gone();
    expect(screen.getByRole("main")).not.toHaveClass("rdr--turning");
  });

  it("turns a leaf forward and back, and none at all when the system asks for less motion", async () => {
    screens(false);
    open({ source: source(13, 0.707) });
    await gone();

    key("ArrowRight");
    expect(leaf()).toHaveClass("rdr-leaf--next");
    expect(screen.getByRole("main")).toHaveClass("rdr--turning");
    await gone();
    key("ArrowLeft");
    expect(leaf()).toHaveClass("rdr-leaf--prev");
    await gone();
  });

  it("does not turn a leaf for a reader that asked for less motion", () => {
    screens(true);
    open({ source: source(13, 0.707) });

    expect(document.querySelector(".rdr-turns")).toBeNull();
    expect(screen.getByRole("main")).toHaveClass("rdr--still");
    key("ArrowRight");
    expect(bar()).toHaveTextContent("Pages 3–4 of 13");
    expect(document.querySelector(".rdr-turns")).toBeNull();
  });
});
