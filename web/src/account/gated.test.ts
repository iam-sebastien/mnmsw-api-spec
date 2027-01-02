import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIGN_IN_ENDED } from "@/library/signInEnded";
import { SignInEndedError, fetchGated, forgetGatedData, keepUnlessKept, remember } from "./gated";

const mocks = vi.hoisted(() => ({ resumeSession: vi.fn(), forgetSession: vi.fn() }));
vi.mock("@/library/session", () => ({ resumeSession: mocks.resumeSession, forgetSession: mocks.forgetSession }));

const signedIn = (token: string | null = "tok") => mocks.resumeSession.mockResolvedValue({ token: async () => token });
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let ended: Event[];
const listen = (event: Event) => ended.push(event);

beforeEach(() => {
  mocks.resumeSession.mockReset();
  mocks.forgetSession.mockReset();
  ended = [];
  window.addEventListener(SIGN_IN_ENDED, listen);
  forgetGatedData();
});
afterEach(() => {
  window.removeEventListener(SIGN_IN_ENDED, listen);
  vi.unstubAllGlobals();
});

describe("asking the server for what is for signed-in visitors", () => {
  it("carries the sign-in's token, and nothing else, with the request", async () => {
    signedIn("abc");
    const fetchMock = vi.fn().mockResolvedValue(answer([1, 2]));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchGated("/api/study/books/git")).toEqual([1, 2]);
    expect(fetchMock).toHaveBeenCalledWith("/api/study/books/git", { headers: { Authorization: "Bearer abc" } });
    expect(ended).toHaveLength(0);
  });

  it("asks nothing, forgets the sign-in and says so to the page when nobody is signed in or the token has run out", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const held of [null, "expired"]) {
      mocks.resumeSession.mockResolvedValue(held === null ? null : { token: async () => null });
      await expect(fetchGated("/api/study/books/git")).rejects.toBeInstanceOf(SignInEndedError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.forgetSession).toHaveBeenCalledTimes(2);
    expect(ended).toHaveLength(2);
  });

  it("does the same when the server refuses the token", async () => {
    signedIn();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer({ error: "authentication required" }, 401)));
    await expect(fetchGated("/api/study/answers/git")).rejects.toThrow("Your sign-in has ended.");
    expect(mocks.forgetSession).toHaveBeenCalledTimes(1);
    expect(ended).toHaveLength(1);
  });

  it("is an ordinary failure, with the sign-in left alone, for any other answer or for no answer", async () => {
    signedIn();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer({ error: "nope" }, 503)));
    await expect(fetchGated("/api/study/books/git")).rejects.toThrow(/could not be read \(503\)/);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(fetchGated("/api/study/books/git")).rejects.toThrow("offline");
    expect(mocks.forgetSession).not.toHaveBeenCalled();
    expect(ended).toHaveLength(0);
  });
});

describe("what is kept in the page", () => {
  it("is asked for once under a name, handed back as the same promise, and forgotten when the ask fails", async () => {
    const make = vi.fn().mockResolvedValue("rows");
    expect(remember("books:git", make)).toBe(remember("books:git", make));
    expect(make).toHaveBeenCalledTimes(1);
    const fail = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("ok");
    await expect(remember("books:linux", fail)).rejects.toThrow("down");
    await expect(remember("books:linux", fail)).resolves.toBe("ok");
  });

  it("can be given a value that is already in hand, which never replaces what is there, and is cleared together", async () => {
    keepUnlessKept("books:docker", "first");
    keepUnlessKept("books:docker", "second");
    await expect(remember("books:docker", async () => "asked")).resolves.toBe("first");
    forgetGatedData();
    await expect(remember("books:docker", async () => "asked")).resolves.toBe("asked");
  });
});
