import { visitorProvider } from "@/account/provider";
import { authorizationUrl, discover, exchangeCode, logoutUrl, newFlow, safeReturn, type Flow, type Identity, type Purpose } from "./oidc";
import { go } from "./navigate";

/**
 * Sign-in for the whole site: the library's editor and the visitors' accounts (saved notes and progress). The provider is whichever
 * standard OpenID Connect service the site is set up with (account/provider.ts); it is never the lab's own sign-in. A visitor who
 * never signs in never touches the provider: nothing below asks anything until the person presses "Sign in" or "Create account",
 * or has signed in before in this browser.
 *
 * Where things are kept:
 *  - localStorage "bashdojo.library.signin" = "1": this browser has signed in. A hint, no secret, it grants nothing; it says whether a
 *    page that has no sign-in yet should quietly ask the provider, and it is how a sign-out in one tab reaches the others.
 *  - sessionStorage, for this tab only: the ID token once the provider has answered (so the next page of the same tab asks nobody),
 *    and the short record of a sign-in under way (state, nonce and PKCE secret) from leaving for the provider to coming back.
 *
 * The provider always sends the person back to the home page with its answer in the address (one address to register with it);
 * `finishReturn` reads the answer before the page is drawn and puts the person back where they were. The library checks the token on every call.
 */
const HINT = "bashdojo.library.signin";
const SESSION = "bashdojo.oidc.session";
const FLOW = "bashdojo.oidc.flow";
const SILENT = "bashdojo.oidc.silent";
const FLOW_LIFETIME_MS = 10 * 60 * 1000;
const SILENT_GAP_MS = 30 * 1000;
/** A token this close to running out is treated as run out: the request it goes with would arrive too late. */
const MARGIN_SECONDS = 30;

function read(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

function write(storage: () => Storage, key: string, value: string | null) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    // Storage is off: this page still works for its own life, and the next one simply does not pick the sign-in up.
  }
}

const local = () => window.localStorage;
const tab = () => window.sessionStorage;

function hinted(): boolean {
  return read(local, HINT) === "1";
}

function hint(on: boolean) {
  write(local, HINT, on ? "1" : null);
  announce();
}

function isIdentity(value: unknown): value is Identity {
  if (typeof value !== "object" || value === null) return false;
  const found = value as Record<string, unknown>;
  return typeof found.token === "string" && typeof found.exp === "number" && typeof found.sub === "string"
    && (found.name === null || typeof found.name === "string");
}

/** The sign-in this tab holds, if it is still good and this browser has not signed out since. */
function held(): Identity | null {
  const raw = read(tab, SESSION);
  if (!raw) return null;
  try {
    const found: unknown = JSON.parse(raw);
    if (hinted() && isIdentity(found) && found.exp > Date.now() / 1000) return found;
  } catch {
    // unreadable: dropped below
  }
  write(tab, SESSION, null);
  return null;
}

// What the bar shows without asking anyone: whether this browser has signed in, and under which name once this tab knows it.
const listeners = new Set<() => void>();

function announce() {
  for (const listener of listeners) listener();
}

export function subscribeAccount(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** "out" for a browser with no sign-in, else "in:" and the name (empty while this tab has not picked the sign-in up). A plain string, for useSyncExternalStore. */
export function accountSnapshot(): string {
  return hinted() ? `in:${held()?.name ?? ""}` : "out";
}

export interface Session {
  /** A token that is good for at least half a minute, or null once the sign-in has ended. */
  token: () => Promise<string | null>;
  /** The account's opaque id (the token's `sub`): it tells one account's notes in this browser from another's. */
  subject: string;
  /** The account's user name, for the bar. */
  name: string | null;
}

function sessionOf(identity: Identity): Session {
  return {
    subject: identity.sub,
    name: identity.name,
    async token() {
      const now = held();
      return now && now.exp - MARGIN_SECONDS > Date.now() / 1000 ? now.token : null;
    },
  };
}

const redirectUri = () => `${window.location.origin}/`;
const here = () => safeReturn(`${window.location.pathname}${window.location.search}`);

async function leave(purpose: Purpose, returnTo: string, replace = false): Promise<boolean> {
  const provider = await visitorProvider();
  if (!provider) return false;
  const endpoints = await discover(provider);
  const flow = newFlow(returnTo, purpose === "silent");
  const address = await authorizationUrl(endpoints, provider, flow, redirectUri(), purpose);
  write(tab, FLOW, JSON.stringify(flow));
  if (replace) go(address, true);
  else go(address);
  return true;
}

async function attempt(): Promise<Session | null> {
  const identity = held();
  if (identity) return sessionOf(identity);
  if (!hinted()) return null;
  // Signed in before in this browser, but not yet in this tab. Ask the provider without showing anything, at most once in a while,
  // so a provider that answers without a session cannot send the page round in circles.
  const last = Number(read(tab, SILENT));
  if (Number.isFinite(last) && Date.now() - last < SILENT_GAP_MS) {
    hint(false);
    return null;
  }
  write(tab, SILENT, String(Date.now()));
  try {
    if (await leave("silent", here())) return new Promise<Session | null>(() => {}); // the page is on its way to the provider
  } catch {
    // The provider could not be reached or did not describe itself: the page carries on as a visitor's.
  }
  hint(false);
  return null;
}

let resuming: Promise<Session | null> | null = null;

/**
 * Picks up a sign-in made earlier, or returns null (and stops trying) when there is none or the site has no sign-in. A tab that
 * already holds one answers at once, with no request. One try for each page: a second call (React runs effects twice in development)
 * gets the first one's answer.
 */
export function resumeSession(): Promise<Session | null> {
  resuming ??= attempt();
  return resuming;
}

/** Forgets the answer, for tests: a page load is what normally ends it. */
export function forgetResumedSession() {
  resuming = null;
}

async function begin(purpose: Purpose, returnTo?: string, replace = false): Promise<boolean> {
  return leave(purpose, returnTo === undefined ? here() : safeReturn(returnTo), replace);
}

/**
 * Sends the person to the provider to sign in and back to `returnTo` (a path on this site; by default the page they are on). False when this
 * site has no sign-in set up. With `replace` the provider's page takes this page's place in the history (for a page that exists only to send
 * people on, such as /signin).
 */
export const beginSignIn = (returnTo?: string, replace = false) => begin("signin", returnTo, replace);

/** The same, to the provider's page for making an account (it shows only if the provider allows people to sign up). */
export const beginRegistration = (returnTo?: string, replace = false) => begin("register", returnTo, replace);

function takeFlow(): Flow | null {
  const raw = read(tab, FLOW);
  write(tab, FLOW, null);
  if (!raw) return null;
  try {
    const found = JSON.parse(raw) as Partial<Flow>;
    if (typeof found.state === "string" && typeof found.nonce === "string" && typeof found.verifier === "string"
        && typeof found.at === "number" && typeof found.returnTo === "string") {
      return { state: found.state, nonce: found.nonce, verifier: found.verifier, at: found.at, silent: found.silent === true, returnTo: safeReturn(found.returnTo) };
    }
  } catch {
    // not a record this code wrote
  }
  return null;
}

/** Whether this page is where the provider has just sent the person back to: its answer (or its refusal) is in the address, for a sign-in this tab started. */
export function isReturning(): boolean {
  try {
    const query = new URLSearchParams(window.location.search);
    return window.location.pathname === "/" && query.has("state") && (query.has("code") || query.has("error")) && read(tab, FLOW) !== null;
  } catch {
    return false;
  }
}

/**
 * Reads the provider's answer and returns the address to send the person on to: where they were. A sign-in that was refused, cancelled,
 * stale or not made by this tab changes nothing and is simply left behind.
 */
export async function finishReturn(): Promise<string> {
  const query = new URLSearchParams(window.location.search);
  const flow = takeFlow();
  if (!flow || flow.state !== query.get("state") || Date.now() - flow.at > FLOW_LIFETIME_MS) return "/";
  const code = query.get("code");
  if (!code) {
    if (flow.silent) hint(false); // no session at the provider: this browser is not signed in after all
    return flow.returnTo;
  }
  try {
    const provider = await visitorProvider();
    if (!provider) throw new Error("no provider");
    const identity = await exchangeCode(await discover(provider), provider, flow, code, redirectUri());
    write(tab, SESSION, JSON.stringify(identity));
    hint(true);
  } catch {
    if (flow.silent) hint(false);
  }
  return flow.returnTo;
}

/** Signs out, at the provider too, and returns to the home page. What the browser holds (notes, progress) stays. */
export async function endSession(): Promise<void> {
  const token = held()?.token ?? null;
  write(tab, SESSION, null);
  hint(false);
  const home = `${window.location.origin}/`;
  try {
    const provider = await visitorProvider();
    const address = provider ? logoutUrl(await discover(provider), provider, token, home) : null;
    if (address) {
      go(address);
      return;
    }
  } catch {
    // The provider could not be reached: signing out here still works.
  }
  go(home);
}

/** Forgets a sign-in that the server no longer accepts. */
export function forgetSession() {
  write(tab, SESSION, null);
  hint(false);
}

/** Whether this browser has signed in before (a hint, not a proof: the library's check settles it). */
export function hasSignedInBefore(): boolean {
  return hinted();
}
