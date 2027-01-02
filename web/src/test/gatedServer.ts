import { vi } from "vitest";
import { forgetResumedSession } from "@/library/session";
import { forgetGatedData } from "@/account/gated";
import { signInForTest, signOutForTest } from "./signedIn";

/**
 * What the server sends only to a signed-in visitor, for tests: the interview questions and answers (app/study_data, behind /api/study)
 * and the addresses on Explore environment (app/environment_data, behind /api/environment), the real files, read when a test asks for
 * them. `stubGatedServer` signs a visitor in and answers those calls from the files; `rawBook` and `rawAnswers` read the questions
 * directly, for tests of the data itself.
 */
const books = import.meta.glob("../../../app/study_data/books/*.json", { import: "default" });
const answers = import.meta.glob("../../../app/study_data/answers/*.json", { import: "default" });
const services = import.meta.glob("../../../app/environment_data/services.json", { import: "default" });

export const rawBook = async (slug: string) => (await books[`../../../app/study_data/books/${slug}.json`]?.()) as unknown[] | undefined;
export const rawAnswers = async (slug: string) => (await answers[`../../../app/study_data/answers/${slug}.json`]?.()) as unknown[] | undefined;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** What the server would answer for an address and a token; the token must be the one `signInForTest` writes unless `allowed` says otherwise. */
export async function gatedAnswer(address: string, token: string | null, allowed = "test-token"): Promise<Response> {
  if (token !== allowed) return json({ error: "authentication required" }, 401);
  const one = /^\/api\/study\/(books|answers)\/([a-z0-9-]+)$/.exec(address);
  if (one) {
    const data = one[1] === "books" ? await rawBook(one[2] as string) : await rawAnswers(one[2] as string);
    return data ? json(data) : json({ error: "no such book" }, 404);
  }
  if (address === "/api/environment/services") return json(await services["../../../app/environment_data/services.json"]!());
  if (address === "/api/study/books") {
    const every: Record<string, unknown> = {};
    for (const path of Object.keys(books)) every[/\/([a-z0-9-]+)\.json$/.exec(path)![1] as string] = await books[path]!();
    return json(every);
  }
  return json({ error: "not found" }, 404);
}

/** Stubs `fetch` with the calls that are for signed-in visitors (and nothing else: any other address is a failure) for a test that fakes the sign-in itself. Returns the stub, to count the calls. */
export function stubGatedFetch(token = "test-token") {
  forgetGatedData();
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const header = new Headers(init?.headers).get("Authorization");
    return /^\/api\/(study|environment)\//.test(String(input)) ? gatedAnswer(String(input), header?.replace(/^Bearer /, "") ?? null, token) : new Response("{}", { status: 500 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Signs a visitor in, for the real session code, and stubs `fetch` with those calls. */
export function stubGatedServer(token = "test-token") {
  signInForTest("Ada", token);
  forgetResumedSession();
  return stubGatedFetch(token);
}

/** Puts the browser back as it was. */
export function endGatedServer() {
  signOutForTest();
  forgetResumedSession();
  forgetGatedData();
  vi.unstubAllGlobals();
}
