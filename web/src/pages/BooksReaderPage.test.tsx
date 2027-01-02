import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BooksReaderPage from "./BooksReaderPage";

// A picture, which jsdom does not load: this one is 800 x 999 as soon as it is asked for. `broken` ones fail to load.
function pictures(outcome: "load" | "error") {
  vi.stubGlobal("Image", class {
    naturalWidth = 800;
    naturalHeight = 999;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_: string) {
      queueMicrotask(() => (outcome === "load" ? this.onload?.() : this.onerror?.()));
    }
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("BooksReaderPage", () => {
  it("opens a picture from the shelves in the book reader, under its shelf", async () => {
    pictures("load");
    render(<BooksReaderPage id="production-troubleshooting" />);

    expect(screen.getByRole("status")).toHaveTextContent("Opening Kubernetes Production Troubleshooting…");
    expect(await screen.findByRole("main", { name: "Kubernetes Production Troubleshooting, as a book" })).toBeInTheDocument();
    expect(document.querySelector(".rdr-where")).toHaveTextContent("Cheatsheets / Kubernetes Production Troubleshooting");
  });

  it("points at the file itself, and back to the shelves, when a book cannot be opened", async () => {
    pictures("error");
    render(<BooksReaderPage id="production-troubleshooting" />);

    expect(await screen.findByText("Kubernetes Production Troubleshooting could not be opened here.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the file itself in a new tab" })).toHaveAttribute("href", "/assets/book-kubernetes-production-troubleshooting.jpg");
    expect(screen.getByRole("link", { name: "Back to the Books shelves" })).toHaveAttribute("href", "/books");
  });

  it("says there is no such book for an address that names none", () => {
    render(<BooksReaderPage id="nope" />);

    expect(screen.getByText("There is no such book.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /itself/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to the Books shelves" })).toHaveAttribute("href", "/books");
  });
});
