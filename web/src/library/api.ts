import { MAX_BOOK_BYTES, parseBook, parseLibrary, type LibraryBook, type LibraryView, type Visibility } from "./types";

/** A refusal or failure of a library call: the HTTP status (0 when no answer came) and what the server said. */
export class LibraryError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "LibraryError";
  }
}

const BASE = "/api/library";
const bearer = (token?: string): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

/** What to tell the person, in plain words, for a failed call. */
export function describeFailure(error: unknown): string {
  if (!(error instanceof LibraryError)) return "Something went wrong with the library.";
  switch (error.status) {
    case 401: return "Your sign-in has ended. Sign in again.";
    case 403: return "This account may not change the library.";
    case 404: return error.message || "The library is not available on this site.";
    case 413: return `That file is over ${MAX_BOOK_BYTES / 1024 / 1024} MB.`;
    case 415: return "Only PDF, JPEG, PNG and WebP files can be added.";
    case 429: return "Another upload is running. Try again in a minute.";
    case 503: return "The library's storage is not reachable right now.";
    default: return error.message || "The library could not be reached.";
  }
}

async function refusal(response: Response): Promise<LibraryError> {
  let said = "";
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && typeof (body as { error?: unknown }).error === "string") said = (body as { error: string }).error;
  } catch {
    // The answer was not JSON (an error page from something in front of the library): the status says enough.
  }
  return new LibraryError(response.status, said);
}

/** The shelves this visitor may see; with an editor's token, every book. */
export async function fetchLibrary(token?: string, fetcher: typeof fetch = fetch): Promise<LibraryView> {
  let response: Response;
  try {
    response = await fetcher(`${BASE}/shelf`, { headers: { Accept: "application/json", ...bearer(token) }, cache: "no-store" });
  } catch {
    throw new LibraryError(0, "The library could not be reached.");
  }
  if (!response.ok) throw await refusal(response);
  // Where no library sits behind this address, the site's own page shell can answer instead: that is "not available", not data.
  if (!(response.headers.get("Content-Type") ?? "").includes("application/json")) throw new LibraryError(404, "The library is not available on this site.");
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new LibraryError(0, "The library answered in a form this page does not know.");
  }
  const view = parseLibrary(body);
  if (!view) throw new LibraryError(0, "The library answered in a form this page does not know.");
  return view;
}

export interface NewBook {
  title: string;
  author: string;
  shelf: string;
  visibility: Visibility;
  pages: number;
}

/**
 * Sends a file to the library. The file is the request body and its details travel in one header, so the whole book is stored or
 * nothing is. XMLHttpRequest, because `fetch` cannot report how much of a 100 MB upload has gone. `cancel` stops it.
 */
export function uploadBook(token: string, file: File, book: NewBook, onProgress: (sent: number, total: number) => void): { done: Promise<LibraryBook>; cancel: () => void } {
  const request = new XMLHttpRequest();
  const done = new Promise<LibraryBook>((resolve, reject) => {
    request.open("POST", `${BASE}/books`);
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    request.setRequestHeader("Accept", "application/json");
    request.setRequestHeader("X-Book-Meta", encodeURIComponent(JSON.stringify(book)));
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded, event.total);
    request.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(request.responseText);
      } catch {
        // Not JSON: handled as a failure below.
      }
      const added = request.status === 201 ? parseBook(body) : null;
      if (added) return resolve(added);
      const said = typeof (body as { error?: unknown } | null)?.error === "string" ? (body as { error: string }).error : "";
      reject(new LibraryError(request.status, said));
    };
    // A refusal that comes before the body is read (a sign-in that has ended) can reset the connection before any answer is seen.
    request.onerror = () => reject(new LibraryError(0, "The upload stopped before it finished. Check that you are still signed in, then try again."));
    request.onabort = () => reject(new LibraryError(0, "The upload was cancelled."));
    request.send(file);
  });
  return { done, cancel: () => request.abort() };
}

async function sendJson(method: "PATCH" | "DELETE", id: string, token: string, body?: unknown, fetcher: typeof fetch = fetch): Promise<unknown> {
  let response: Response;
  try {
    response = await fetcher(`${BASE}/books/${encodeURIComponent(id)}`, {
      method,
      headers: { Accept: "application/json", ...bearer(token), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new LibraryError(0, "The library could not be reached.");
  }
  if (!response.ok) throw await refusal(response);
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** Changes a book's title, author, shelf or who may read it. Only the fields given change. */
export async function changeBook(token: string, id: string, fields: Partial<Pick<NewBook, "title" | "author" | "shelf" | "visibility">>, fetcher?: typeof fetch): Promise<LibraryBook> {
  const book = parseBook(await sendJson("PATCH", id, token, fields, fetcher));
  if (!book) throw new LibraryError(0, "The library answered in a form this page does not know.");
  return book;
}

/** Removes a book and its file. */
export async function removeBook(token: string, id: string, fetcher?: typeof fetch): Promise<void> {
  await sendJson("DELETE", id, token, undefined, fetcher);
}
