import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bookReadPath } from "@/content/bookshelf";
import { STORAGE_KEY, type NoteEntry } from "@/content/notebook";
import { spineOf } from "@/components/books/Shelves";
import { book, shelfOf, stubLibrary, viewOf } from "@/library/fixtures";
import { BooksPage } from "./BooksPage";

const session = vi.hoisted(() => ({
  resumeSession: vi.fn(),
  beginSignIn: vi.fn(),
  endSession: vi.fn(),
  forgetSession: vi.fn(),
  hasSignedInBefore: vi.fn().mockReturnValue(false),
  accountSnapshot: vi.fn().mockReturnValue("out"),
  subscribeAccount: vi.fn().mockReturnValue(() => undefined),
  beginRegistration: vi.fn(),
}));
vi.mock("@/library/session", () => session);
const api = vi.hoisted(() => ({ uploadBook: vi.fn(), changeBook: vi.fn(), removeBook: vi.fn() }));
vi.mock("@/library/api", async (original) => ({ ...(await original<typeof import("@/library/api")>()), ...api }));
vi.mock("@/library/pdfPages", () => ({ countPdfPages: vi.fn().mockResolvedValue(7) }));

const note = (id: string, over: Partial<NoteEntry> = {}): NoteEntry => ({ id, title: `Note ${id}`, category: "Learning", tags: ["bgp"], body: `Body ${id}`, updated: 1_700_000_000_000, ...over });
const shelf = (name: string) => screen.getByRole("region", { name });
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SHELVES = [
  shelfOf("Kubernetes", [book("k8s-notes", { title: "Kubernetes Notes", author: "A. Author" }), book("k8s-sheet", { title: "Kubernetes Cheat Sheet", kind: "image", pages: 1, bytes: 400_000 })], "Clusters."),
  shelfOf("Linux", [book("linux-notes", { title: "Linux Notes" })]),
];
const PUBLIC_VIEW = viewOf(SHELVES);
const EDITOR_VIEW = viewOf([...SHELVES, shelfOf("Secrets", [book("closed", { title: "Closed Book", visibility: "private", author: "Other Person" })])], true);

beforeEach(() => {
  window.localStorage.clear();
  // The library answers only to someone signed in, so every test here is by an ordinary account unless it says otherwise.
  session.resumeSession.mockResolvedValue({ token: async () => "tok" });
  session.beginSignIn.mockResolvedValue(true);
  session.endSession.mockResolvedValue(undefined);
  for (const fn of Object.values(api)) fn.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Books", () => {
  it("sits in the site's container, so its left edge is the header's", async () => {
    stubLibrary(PUBLIC_VIEW);
    render(<BooksPage />);
    await screen.findByRole("region", { name: "Kubernetes" });
    expect(document.querySelector(".cat")).toHaveClass("shell");
    // .shell sets the width and the side margins; the catalog sheet must not set its own, or the edges drift apart again.
    const sheet = readFileSync("src/styles/study-catalog.css", "utf8");
    const rule = /^\.cat \{([^}]*)\}/m.exec(sheet)?.[1] ?? "";
    expect(rule).toContain("padding-block");
    expect(rule).not.toMatch(/(^|[\s;])(max-width|width|margin|padding)\s*:/);
  });

  it("has a heading, says whose the books are, and counts what the library sent", async () => {
    stubLibrary(PUBLIC_VIEW);
    render(<BooksPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Books" })).toBeInTheDocument();
    expect(screen.getByText(/work of the person named under it/)).toBeInTheDocument();
    await screen.findByRole("region", { name: "Kubernetes" });
    const stats = Object.fromEntries([...document.querySelectorAll(".cat-stats div")].map((tile) => [tile.querySelector("dt")!.textContent, tile.querySelector("dd")!.textContent]));
    expect(stats).toEqual({ books: "3", shelves: "3", notes: "0" });
  });

  it("stands each book on its shelf as a link to its reader, in this tab, as the interview books are", async () => {
    stubLibrary(PUBLIC_VIEW);
    render(<BooksPage />);
    await screen.findByRole("region", { name: "Kubernetes" });

    for (const { name, books } of SHELVES) {
      for (const one of books) {
        const link = within(shelf(name)).getByRole("link", { name: new RegExp(`^${escaped(one.title)}${one.author ? `, by ${escaped(one.author)}` : ": "}`) });
        expect(link).toHaveAttribute("href", bookReadPath(one.id));
        expect(link).not.toHaveAttribute("target");
        expect(link).toHaveAccessibleName(expect.stringContaining("Opens the book"));
        expect(link).toHaveAccessibleName(expect.stringContaining(one.kind === "pdf" ? `a PDF of ${one.pages} pages` : "a picture"));
        // The author stands under the plank, so two books with the same title are told apart; a book that names none says so.
        expect(within(link.closest("li") as HTMLElement).getByText(one.author ?? "No author named")).toBeInTheDocument();
      }
    }
  });

  it("gives a signed-in reader no way to add, edit or see a private book, and asks the library with the token", async () => {
    const fetchMock = stubLibrary(PUBLIC_VIEW);
    render(<BooksPage />);
    await screen.findByRole("region", { name: "Kubernetes" });

    expect(screen.queryByRole("button", { name: /Add a book/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByText("Private")).toBeNull();
    expect(screen.queryByRole("button", { name: /Editor sign-in|Sign out/ })).toBeNull();
    expect(fetchMock.mock.calls[0]![1]!.headers).toEqual({ Accept: "application/json", Authorization: "Bearer tok" });
  });

  it("asks the library nothing, and invites a sign-in, when nobody is signed in", async () => {
    session.resumeSession.mockResolvedValue(null);
    const fetchMock = stubLibrary(PUBLIC_VIEW);
    render(<BooksPage />);

    expect(await screen.findByRole("heading", { level: 1, name: "Sign in to open the books" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup");
    expect(screen.queryByRole("region", { name: "Kubernetes" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says so, and can try again, when the library cannot be reached", async () => {
    let up = false;
    const fetchMock = stubLibrary(() => {
      if (!up) throw new TypeError("network");
      return new Response(JSON.stringify(PUBLIC_VIEW), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    render(<BooksPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("The library could not be reached.");
    expect(screen.getByRole("link", { name: /Search, templates and backup/ })).toBeInTheDocument();
    up = true;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Linux" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("says the library is not on this site where the address answers with the site's own page", async () => {
    stubLibrary(new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html" } }));
    render(<BooksPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The library is not available on this site.");
  });

  it("shows the editor every book, private ones marked, asks with the token, and offers to add and edit", async () => {
    session.resumeSession.mockResolvedValue({ token: async () => "tok" });
    const fetchMock = stubLibrary(EDITOR_VIEW);
    render(<BooksPage />);

    expect(await screen.findByRole("region", { name: "Secrets" })).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]![1]!.headers).toEqual({ Accept: "application/json", Authorization: "Bearer tok" });
    expect(screen.getByRole("button", { name: "Add a book" })).toBeInTheDocument();
    expect(screen.getByText(/Signed in as the owner/)).toBeInTheDocument();
    expect(within(shelf("Secrets")).getByText("Private")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Edit / })).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it("shows someone signed in who is not an editor the public books, with no tools to change them", async () => {
    stubLibrary(PUBLIC_VIEW);
    render(<BooksPage />);

    expect(await screen.findByRole("region", { name: "Kubernetes" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add a book" })).toBeNull();
    expect(screen.queryByText(/may not change the library/)).toBeNull();
  });

  it("puts the sign-in wall up, and forgets the sign-in, when the library refuses one that has ended", async () => {
    session.resumeSession.mockResolvedValue({ token: async () => "old" });
    stubLibrary(new Response(JSON.stringify({ error: "authentication required" }), { status: 401, headers: { "Content-Type": "application/json" } }));
    render(<BooksPage />);

    expect(await screen.findByRole("heading", { level: 1, name: "Sign in to open the books" })).toBeInTheDocument();
    expect(screen.getByText(/Your sign-in has ended/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Kubernetes" })).toBeNull();
    expect(session.forgetSession).toHaveBeenCalled();
  });

  it("adds a book: picks the file, fills in its details from it, sends it with the token, and shows the new shelves", async () => {
    session.resumeSession.mockResolvedValue({ token: async () => "tok" });
    const fetchMock = stubLibrary(EDITOR_VIEW);
    api.uploadBook.mockImplementation((_token, _file, _details, onProgress: (sent: number, total: number) => void) => {
      onProgress(5, 10);
      return { done: Promise.resolve(book("linux-handout")), cancel: vi.fn() };
    });
    render(<BooksPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Add a book" }));

    const dialog = within(screen.getByRole("dialog", { name: "Add a book" }));
    const file = new File(["%PDF-1.4"], "linux_handout.pdf", { type: "application/pdf" });
    fireEvent.change(dialog.getByLabelText(/^File/), { target: { files: [file] } });
    await waitFor(() => expect(dialog.getByLabelText("Pages")).toHaveValue(7));
    expect(dialog.getByLabelText("Title")).toHaveValue("linux handout");
    expect(dialog.getByLabelText(/Only me, signed in/)).toBeChecked();
    fireEvent.change(dialog.getByLabelText("Shelf"), { target: { value: "Linux" } });
    fireEvent.change(dialog.getByLabelText(/^Author/), { target: { value: "  Me " } });
    fireEvent.click(dialog.getByRole("button", { name: "Add book" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.uploadBook).toHaveBeenCalledWith("tok", file, { title: "linux handout", author: "Me", shelf: "Linux", visibility: "private", pages: 7 }, expect.any(Function));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("asks for a file, a title and a shelf, and says why an upload failed without closing the dialog", async () => {
    session.resumeSession.mockResolvedValue({ token: async () => "tok" });
    stubLibrary(EDITOR_VIEW);
    const { LibraryError } = await import("@/library/api");
    api.uploadBook.mockImplementation(() => ({ done: Promise.reject(new LibraryError(415, "")), cancel: vi.fn() }));
    render(<BooksPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Add a book" }));
    const dialog = within(screen.getByRole("dialog"));

    fireEvent.click(dialog.getByRole("button", { name: "Add book" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Choose a file to add.");
    const file = new File(["x"], "notes.png", { type: "image/png" });
    fireEvent.change(dialog.getByLabelText(/^File/), { target: { files: [file] } });
    fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add book" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("A title and a shelf are needed.");
    fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "Notes" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add book" }));
    await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Only PDF, JPEG, PNG and WebP files can be added."));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("refuses a file over the limit before sending anything", async () => {
    session.resumeSession.mockResolvedValue({ token: async () => "tok" });
    stubLibrary(EDITOR_VIEW);
    render(<BooksPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Add a book" }));
    const big = new File(["x"], "huge.pdf", { type: "application/pdf" });
    Object.defineProperty(big, "size", { value: 101 * 1024 * 1024 });
    fireEvent.change(within(screen.getByRole("dialog")).getByLabelText(/^File/), { target: { files: [big] } });
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent(/limit is 100 MB/);
    expect(api.uploadBook).not.toHaveBeenCalled();
  });

  it("edits a book's details and who may read it, and deletes one only after asking", async () => {
    session.resumeSession.mockResolvedValue({ token: async () => "tok" });
    stubLibrary(EDITOR_VIEW);
    api.changeBook.mockResolvedValue(book("closed"));
    api.removeBook.mockResolvedValue(undefined);
    render(<BooksPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Closed Book" }));

    let dialog = within(screen.getByRole("dialog", { name: "Edit book" }));
    expect(dialog.getByLabelText("Title")).toHaveValue("Closed Book");
    expect(dialog.getByLabelText(/Only me, signed in/)).toBeChecked();
    fireEvent.click(dialog.getByLabelText(/Every signed-in visitor/));
    expect(dialog.getByText(/only if you have the right to share it/)).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "Opened Book" } });
    fireEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.changeBook).toHaveBeenCalledWith("tok", "closed", { title: "Opened Book", author: "Other Person", shelf: "Secrets", visibility: "public" });

    fireEvent.click(screen.getByRole("button", { name: "Edit Closed Book" }));
    dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    expect(api.removeBook).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Keep it" }));
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    fireEvent.click(dialog.getByRole("button", { name: "Yes, delete it" }));
    await waitFor(() => expect(api.removeBook).toHaveBeenCalledWith("tok", "closed"));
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
