import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { book, jsonAnswer, shelfOf, viewOf } from "@/library/fixtures";
import BooksReaderPage from "./BooksReaderPage";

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

// The library gives a file only to a signed-in account, so a picture is fetched with the token and drawn from the answer: `file` is
// what the file request gets back ("load": a picture; "error": a failure), the shelf call gets `view`.
function library(view: ReturnType<typeof viewOf> | (() => never), file: "load" | "error" = "load") {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const address = String(input);
    if (address.endsWith("/api/library/shelf")) return typeof view === "function" ? view() : jsonAnswer(view);
    if (file === "error") return new Response("down", { status: 503 });
    return new Response(new Blob(["x"], { type: "image/png" }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 800, height: 999, close: vi.fn() }));
  return fetchMock;
}

const SHEET = book("k8s-sheet", { title: "Kubernetes Cheat Sheet", kind: "image", pages: 1, bytes: 400_000 });
const CLOSED = book("closed", { title: "Closed Book", kind: "image", pages: 1, visibility: "private" });
const VISITOR = viewOf([shelfOf("Cheatsheets", [SHEET])]);
const EDITOR = viewOf([shelfOf("Cheatsheets", [SHEET, CLOSED])], true);

beforeEach(() => {
  // Only a signed-in account reads the library, so every test is by one unless it says otherwise.
  session.resumeSession.mockResolvedValue({ token: async () => "tok" });
  session.forgetSession.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("BooksReaderPage", () => {
  it("opens a picture from the shelves in the book reader, under its shelf, with the token on the file request", async () => {
    const fetchMock = library(VISITOR);
    render(<BooksReaderPage id="k8s-sheet" />);

    expect(screen.getByRole("status")).toHaveTextContent("Opening the book…");
    expect(await screen.findByRole("main", { name: "Kubernetes Cheat Sheet, as a book" })).toBeInTheDocument();
    expect(document.querySelector(".rdr-where")).toHaveTextContent("Cheatsheets / Kubernetes Cheat Sheet");
    const fileCall = fetchMock.mock.calls.find(([input]) => String(input) === "/api/library/files/k8s-sheet");
    expect(fileCall?.[1]?.headers).toEqual({ Authorization: "Bearer tok" });
  });

  it("says so, with a way back and no link to the bare file, when a public book cannot be opened", async () => {
    library(VISITOR, "error");
    render(<BooksReaderPage id="k8s-sheet" />);

    expect(await screen.findByText("Kubernetes Cheat Sheet could not be opened here.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /itself/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to the Books shelves" })).toHaveAttribute("href", "/books");
  });

  it("says there is no such book for an address that names none, and that a private one opens for the owner only", async () => {
    library(VISITOR);
    render(<BooksReaderPage id="closed" />);

    expect(await screen.findByText(/There is no such book here\. A private book opens only for the owner/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /itself/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to the Books shelves" })).toHaveAttribute("href", "/books");
  });

  it("says plainly that there is no such book to the owner", async () => {
    library(EDITOR);
    render(<BooksReaderPage id="nope" />);
    expect(await screen.findByText("There is no such book.")).toBeInTheDocument();
  });

  it("says so, with a way back, when the library cannot be reached", async () => {
    library(() => { throw new TypeError("network"); });
    render(<BooksReaderPage id="k8s-sheet" />);
    expect(await screen.findByText("The library could not be reached.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the Books shelves" })).toBeInTheDocument();
  });

  it("opens a private book for its owner with the token on the file request", async () => {
    const fetchMock = library(EDITOR);
    render(<BooksReaderPage id="closed" />);

    expect(await screen.findByRole("main", { name: "Closed Book, as a book" })).toBeInTheDocument();
    const fileCall = fetchMock.mock.calls.find(([input]) => String(input) === "/api/library/files/closed");
    expect(fileCall?.[1]?.headers).toEqual({ Authorization: "Bearer tok" });
  });

  it("asks nothing of the library, and offers to sign in again, when nobody is signed in or the sign-in cannot be renewed", async () => {
    for (const resumed of [null, { token: async () => null }]) {
      session.resumeSession.mockResolvedValue(resumed);
      const fetchMock = library(EDITOR);
      const { unmount } = render(<BooksReaderPage id="closed" />);
      expect(await screen.findByText("Your sign-in has ended.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Sign in again" })).toHaveAttribute("href", "/signin");
      expect(fetchMock).not.toHaveBeenCalled();
      unmount();
    }
  });
});
