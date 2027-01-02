import { vi } from "vitest";
import type { LibraryBook, LibraryShelf, LibraryView } from "./types";

/** A book as the API sends it, for tests. */
export const book = (id: string, over: Partial<LibraryBook> = {}): LibraryBook => ({
  id, title: `Book ${id}`, kind: "pdf", file: `/api/library/files/${id}`, pages: 12, bytes: 3_000_000, visibility: "public", added: "2027-01-02T00:00:00Z", ...over,
});
export const shelfOf = (name: string, books: LibraryBook[], blurb = ""): LibraryShelf => ({ name, blurb, books });
export const viewOf = (shelves: LibraryShelf[], editor = false): LibraryView => ({ editor, shelves });

export const jsonAnswer = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Stubs `fetch` so the shelf call gets `view` (or the given answer) and the calls made are recorded. */
export function stubLibrary(answer: LibraryView | Response | (() => Response | Promise<Response>)) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    if (String(input).endsWith("/api/library/shelf")) {
      const next = typeof answer === "function" ? await answer() : answer;
      return next instanceof Response ? next.clone() : jsonAnswer(next);
    }
    return new Response("not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
