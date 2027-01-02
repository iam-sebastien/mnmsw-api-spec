/**
 * What only a signed-in visitor may have is not part of the page's script: the server sends it, and only to a request that carries the
 * sign-in's token (the interview questions and answers, /api/study/..., app/study_api.py; the addresses on Explore environment,
 * /api/environment/..., app/environment_api.py). This is the one place that asks.
 *
 * With no sign-in, or one whose token has run out (an ID token is not renewed while a page stays open), or one the server refuses, it forgets
 * the sign-in, says so to the page (the wall comes back, saying the sign-in has ended) and fails with a SignInEndedError, so a page that
 * called it does not show a half-loaded book as if it were an error of its own.
 */
import { forgetSession, resumeSession } from "@/library/session";
import { SIGN_IN_ENDED } from "@/library/signInEnded";

export class SignInEndedError extends Error {
  constructor() {
    super("Your sign-in has ended.");
    this.name = "SignInEndedError";
  }
}

function ended(): never {
  forgetSession();
  window.dispatchEvent(new Event(SIGN_IN_ENDED));
  throw new SignInEndedError();
}

const kept = new Map<string, Promise<unknown>>();

/** What was asked for under a name, asked for once however many pages want it; a failed ask is forgotten so the next page tries again. */
export function remember<T>(name: string, make: () => Promise<T>): Promise<T> {
  let pending = kept.get(name) as Promise<T> | undefined;
  if (!pending) {
    pending = make();
    kept.set(name, pending);
    pending.catch(() => kept.delete(name));
  }
  return pending;
}

/** Puts an answer already in hand under a name, unless there is one (the rows of every book arrive together, so each book has its own). */
export function keepUnlessKept<T>(name: string, value: T) {
  if (!kept.has(name)) kept.set(name, Promise.resolve(value));
}

/** Forgets everything kept, for tests: a page load is what normally ends it. */
export function forgetGatedData() {
  kept.clear();
}

/** The JSON at one address of a server call that is for signed-in visitors, asked for with the sign-in's token. */
export async function fetchGated<T>(address: string): Promise<T> {
  const session = await resumeSession();
  const token = session ? await session.token() : null;
  if (!token) return ended();
  const response = await fetch(address, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) return ended();
  if (!response.ok) throw new Error(`The data for this page could not be read (${response.status}).`);
  return (await response.json()) as T;
}
