import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOK_SHELVES, bookReadPath } from "@/content/bookshelf";
import { STORAGE_KEY, type NoteEntry } from "@/content/notebook";
import { spineOf } from "@/components/books/Shelves";
import { BooksPage } from "./BooksPage";

const note = (id: string, over: Partial<NoteEntry> = {}): NoteEntry => ({ id, title: `Note ${id}`, category: "Learning", tags: ["bgp"], body: `Body ${id}`, updated: 1_700_000_000_000, ...over });
const shelf = (name: string) => screen.getByRole("region", { name });
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Books", () => {
  it("sits in the site's container, so its left edge is the header's", () => {
    render(<BooksPage />);
    expect(document.querySelector(".cat")).toHaveClass("shell");
    // .shell sets the width and the side margins; the catalog sheet must not set its own, or the edges drift apart again.
    const sheet = readFileSync("src/styles/study-catalog.css", "utf8");
    const rule = /^\.cat \{([^}]*)\}/m.exec(sheet)?.[1] ?? "";
    expect(rule).toContain("padding-block");
    expect(rule).not.toMatch(/(^|[\s;])(max-width|width|margin|padding)\s*:/);
  });

  it("has a heading, says whose the books are, and counts what is on the shelves", () => {
    render(<BooksPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Books" })).toBeInTheDocument();
    expect(screen.getByText(/work of the person named under it/)).toBeInTheDocument();
    const stats = Object.fromEntries([...document.querySelectorAll(".cat-stats div")].map((tile) => [tile.querySelector("dt")!.textContent, tile.querySelector("dd")!.textContent]));
    expect(stats).toEqual({ books: String(BOOK_SHELVES.flatMap((s) => s.books).length), shelves: String(BOOK_SHELVES.length + 1), notes: "0" });
  });

  it("stands each book on its shelf as a link to its reader, in this tab, as the interview books are", () => {
    render(<BooksPage />);

    for (const { name, books } of BOOK_SHELVES) {
      for (const book of books) {
        const link = within(shelf(name)).getByRole("link", { name: new RegExp(`^${escaped(book.title)}${book.author ? `, by ${escaped(book.author)}` : ": "}`) });
        expect(link).toHaveAttribute("href", bookReadPath(book.id));
        expect(link).not.toHaveAttribute("target");
        expect(link).toHaveAccessibleName(expect.stringContaining("Opens the book"));
        expect(link).toHaveAccessibleName(expect.stringContaining(book.kind === "pdf" ? `a PDF of ${book.pages} pages` : "a picture"));
        // The author stands under the plank, so two books with the same title are told apart; a book that names none says so.
        expect(within(link.closest("li") as HTMLElement).getByText(book.author ?? "No author named")).toBeInTheDocument();
      }
    }
  });

  it("has no way to add a file: the books are the ones the page gives", () => {
    render(<BooksPage />);

    expect(screen.queryByLabelText(/add books/i)).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByText(/drop/i)).toBeNull();
  });

  it("makes a bigger book a thicker one, within limits", () => {
    expect(spineOf(1)).toBe(10);
    expect(spineOf(4 * 1024 * 1024)).toBeGreaterThan(spineOf(10 * 1024));
    expect(spineOf(10 ** 12)).toBe(26);
  });

  it("has an empty shelf of notes with the one cover that writes a note, and a link to the full notebook", () => {
    render(<BooksPage />);

    expect(within(shelf("Notebook")).getByText("0 notes")).toBeInTheDocument();
    expect(within(shelf("Notebook")).getByRole("button", { name: /New note/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Search, templates and backup/ })).toHaveAttribute("href", "/books/notebook");
  });

  it("stands the written notes on the notebook's shelf, and opens, writes and saves one without leaving the page", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([note("1", { title: "BGP flapping" })]));
    render(<BooksPage />);

    const notebook = shelf("Notebook");
    expect(within(notebook).getByText("1 note")).toBeInTheDocument();
    fireEvent.click(within(notebook).getByRole("button", { name: /BGP flapping: a note, Learning/ }));
    expect(within(screen.getByRole("dialog")).getByDisplayValue("BGP flapping")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(within(notebook).getByRole("button", { name: /New note/ }));
    fireEvent.change(within(screen.getByRole("dialog")).getByLabelText(/Title/), { target: { value: "Etcd backup" } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Save/ }));

    await waitFor(() => expect(within(shelf("Notebook")).getByRole("button", { name: /Etcd backup/ })).toBeInTheDocument());
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]").map((saved: NoteEntry) => saved.title)).toEqual(["Etcd backup", "BGP flapping"]);
  });
});
