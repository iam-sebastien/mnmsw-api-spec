import { afterEach, describe, expect, it, vi } from "vitest";
import { changeBook, describeFailure, fetchLibrary, LibraryError, removeBook, uploadBook } from "./api";
import { book, jsonAnswer, shelfOf, viewOf } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());

describe("fetchLibrary", () => {
  it("asks for the shelves without a token for a visitor and with one for the editor, and never keeps the answer", async () => {
    const fetcher = vi.fn().mockImplementation(async () => jsonAnswer(viewOf([shelfOf("S", [book("a")])])));
    await fetchLibrary(undefined, fetcher);
    await fetchLibrary("tok", fetcher);
    expect(fetcher.mock.calls[0]![0]).toBe("/api/library/shelf");
    expect(fetcher.mock.calls[0]![1].headers).toEqual({ Accept: "application/json" });
    expect(fetcher.mock.calls[1]![1].headers).toEqual({ Accept: "application/json", Authorization: "Bearer tok" });
    expect(fetcher.mock.calls[0]![1].cache).toBe("no-store");
  });

  it("says 'not available' when something other than the library answers (the site's page shell, an error page)", async () => {
    const page = new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html" } });
    await expect(fetchLibrary(undefined, vi.fn().mockResolvedValue(page))).rejects.toMatchObject({ status: 404 });
    await expect(fetchLibrary(undefined, vi.fn().mockResolvedValue(new Response("nope", { status: 404 })))).rejects.toMatchObject({ status: 404 });
  });

  it("carries the server's status and words for a refusal, and status 0 when nothing answers or the answer is wrong", async () => {
    await expect(fetchLibrary("t", vi.fn().mockResolvedValue(jsonAnswer({ error: "authentication required" }, 401)))).rejects.toMatchObject({ status: 401, message: "authentication required" });
    await expect(fetchLibrary(undefined, vi.fn().mockRejectedValue(new TypeError("network")))).rejects.toMatchObject({ status: 0 });
    await expect(fetchLibrary(undefined, vi.fn().mockResolvedValue(jsonAnswer({ editor: true, shelves: "x" })))).rejects.toMatchObject({ status: 0 });
    await expect(fetchLibrary(undefined, vi.fn().mockResolvedValue(new Response("{broken", { status: 200, headers: { "Content-Type": "application/json" } })))).rejects.toMatchObject({ status: 0 });
  });
});

describe("changing and removing", () => {
  it("sends only what changes, as JSON, with the token, to the book's own address", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonAnswer(book("a", { title: "New" })));
    const changed = await changeBook("tok", "a", { title: "New", visibility: "public" }, fetcher);
    expect(changed.title).toBe("New");
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("/api/library/books/a");
    expect(init.method).toBe("PATCH");
    expect(init.headers).toMatchObject({ Authorization: "Bearer tok", "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual({ title: "New", visibility: "public" });
  });

  it("refuses an answer that is not a book, and reports a refusal", async () => {
    await expect(changeBook("t", "a", { title: "x" }, vi.fn().mockResolvedValue(jsonAnswer({ nonsense: true })))).rejects.toBeInstanceOf(LibraryError);
    await expect(changeBook("t", "a", { title: "x" }, vi.fn().mockResolvedValue(jsonAnswer({ error: "no such book" }, 404)))).rejects.toMatchObject({ status: 404, message: "no such book" });
  });

  it("deletes with the token and no body", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonAnswer({ deleted: "a" }));
    await removeBook("tok", "a", fetcher);
    const [url, init] = fetcher.mock.calls[0]!;
    expect([url, init.method, init.body]).toEqual(["/api/library/books/a", "DELETE", undefined]);
    expect(init.headers).toEqual({ Accept: "application/json", Authorization: "Bearer tok" });
    await expect(removeBook("t", "a", vi.fn().mockResolvedValue(jsonAnswer({ error: "editor access required" }, 403)))).rejects.toMatchObject({ status: 403 });
  });
});

class FakeRequest {
  static last: FakeRequest;
  headers: Record<string, string> = {};
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  status = 0;
  responseText = "";
  method = "";
  url = "";
  body: unknown = null;
  aborted = false;
  constructor() {
    FakeRequest.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.body = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  answer(status: number, body: unknown) {
    this.status = status;
    this.responseText = typeof body === "string" ? body : JSON.stringify(body);
    this.onload?.();
  }
}

describe("uploadBook", () => {
  const file = new File(["%PDF-1.4 data"], "notes.pdf", { type: "application/pdf" });
  const details = { title: "Linux Notes", author: "Me", shelf: "Linux", visibility: "private" as const, pages: 5 };

  it("sends the file itself as the body and its details in one encoded header, with the token, and reports progress", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const seen: number[][] = [];
    const { done } = uploadBook("tok", file, details, (sent, total) => seen.push([sent, total]));
    const request = FakeRequest.last;
    expect([request.method, request.url, request.body]).toEqual(["POST", "/api/library/books", file]);
    expect(request.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(decodeURIComponent(request.headers["X-Book-Meta"]!))).toEqual(details);
    request.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
    request.upload.onprogress?.({ lengthComputable: false, loaded: 0, total: 0 });
    request.answer(201, book("linux-notes", { visibility: "private" }));
    expect((await done).id).toBe("linux-notes");
    expect(seen).toEqual([[5, 10]]);
  });

  it("carries the server's refusal, and explains a connection that was cut before any answer", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const refused = uploadBook("t", file, details, () => undefined);
    FakeRequest.last.answer(415, { error: "only PDF, JPEG, PNG and WebP files are accepted" });
    await expect(refused.done).rejects.toMatchObject({ status: 415 });
    const cut = uploadBook("t", file, details, () => undefined);
    FakeRequest.last.onerror?.();
    await expect(cut.done).rejects.toMatchObject({ status: 0, message: expect.stringContaining("still signed in") });
    const odd = uploadBook("t", file, details, () => undefined);
    FakeRequest.last.answer(201, { not: "a book" });
    await expect(odd.done).rejects.toBeInstanceOf(LibraryError);
  });

  it("can be stopped", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const { done, cancel } = uploadBook("t", file, details, () => undefined);
    cancel();
    expect(FakeRequest.last.aborted).toBe(true);
    await expect(done).rejects.toMatchObject({ status: 0, message: "The upload was cancelled." });
  });
});

describe("describeFailure", () => {
  it("says, in plain words, what each kind of failure means for the person", () => {
    expect(describeFailure(new LibraryError(401, ""))).toMatch(/Sign in again/);
    expect(describeFailure(new LibraryError(403, ""))).toMatch(/may not change/);
    expect(describeFailure(new LibraryError(413, ""))).toMatch(/over 100 MB/);
    expect(describeFailure(new LibraryError(415, ""))).toMatch(/PDF, JPEG, PNG and WebP/);
    expect(describeFailure(new LibraryError(429, ""))).toMatch(/Another upload/);
    expect(describeFailure(new LibraryError(503, ""))).toMatch(/storage/);
    expect(describeFailure(new LibraryError(0, "Custom words."))).toBe("Custom words.");
    expect(describeFailure(new Error("x"))).toBe("Something went wrong with the library.");
  });
});
