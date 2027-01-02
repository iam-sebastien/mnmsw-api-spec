import type { Provider } from "@/account/provider";

/**
 * OpenID Connect for the site's visitors, in the browser, with any standard provider (authorization code with PKCE, no client secret):
 * discovery, the request, the code exchange and the checks on the ID token that comes back. It keeps nothing itself; library/session.ts
 * decides where the pieces live. The server never trusts what this file decides: it checks the ID token's signature again on every call.
 */

export class OidcError extends Error {}

export interface Endpoints {
  authorization: string;
  token: string;
  /** Where to send a person to end the provider's own session, when the provider has one. */
  endSession: string | null;
  /** Whether the provider says it understands `prompt=create` (a sign-up screen). */
  promptCreate: boolean;
}

/** What is kept between leaving for the provider and coming back. One sign-in at a time in a tab. */
export interface Flow {
  state: string;
  nonce: string;
  verifier: string;
  /** Where to put the person back afterwards: a path on this site. */
  returnTo: string;
  /** A check that asks for no screen (`prompt=none`), made on a page load for someone who signed in before. */
  silent: boolean;
  at: number;
}

export interface Identity {
  token: string;
  /** Seconds since 1970 when the ID token stops being good. */
  exp: number;
  sub: string;
  name: string | null;
}

const REQUEST_MS = 8000;

function timeout(): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(REQUEST_MS) : undefined;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.hash ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Auth0 has a logout address of its own and, on older tenants, does not list the standard one. */
function fallbackLogout(provider: Provider): string | null {
  const url = new URL(provider.issuer);
  return url.hostname.endsWith(".auth0.com") ? `${url.origin}/v2/logout` : null;
}

const discovered = new Map<string, Promise<Endpoints>>();

async function load(provider: Provider, fetcher: typeof fetch): Promise<Endpoints> {
  const address = `${provider.issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`;
  const response = await fetcher(address, { headers: { Accept: "application/json" }, cache: "no-store", credentials: "omit", redirect: "error", signal: timeout() });
  if (!response.ok) throw new OidcError("The sign-in service did not answer.");
  const document: unknown = await response.json();
  if (!isRecord(document) || document.issuer !== provider.issuer) throw new OidcError("The sign-in service is not the one this site is set up for.");
  const authorization = httpsUrl(document.authorization_endpoint);
  const token = httpsUrl(document.token_endpoint);
  if (!authorization || !token) throw new OidcError("The sign-in service does not describe itself completely.");
  const methods = document.code_challenge_methods_supported;
  if (Array.isArray(methods) && !methods.includes("S256")) throw new OidcError("The sign-in service cannot do the safer sign-in this site needs.");
  const prompts = document.prompt_values_supported;
  return {
    authorization,
    token,
    endSession: httpsUrl(document.end_session_endpoint) ?? fallbackLogout(provider),
    promptCreate: Array.isArray(prompts) && prompts.includes("create"),
  };
}

/** The provider's addresses, read once for each page. Throws OidcError when the provider cannot be used. */
export function discover(provider: Provider, fetcher: typeof fetch = fetch): Promise<Endpoints> {
  let pending = discovered.get(provider.issuer);
  if (!pending) {
    pending = load(provider, fetcher);
    discovered.set(provider.issuer, pending);
    pending.catch(() => discovered.delete(provider.issuer));
  }
  return pending;
}

export function forgetDiscovery() {
  discovered.clear();
}

function base64Url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function random(bytes: number): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function challenge(verifier: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/** A path on this site, else "/": what a person may be sent back to after signing in. Never another address. */
export function safeReturn(value: unknown): string {
  return typeof value === "string" && /^\/(?![/\\])[^\s\\]{0,2000}$/.test(value) ? value : "/";
}

export function newFlow(returnTo: string, silent: boolean): Flow {
  return { state: random(24), nonce: random(24), verifier: random(48), returnTo: safeReturn(returnTo), silent, at: Date.now() };
}

export type Purpose = "signin" | "register" | "silent";

/** The address to send the browser to, to sign in (or up, or to check quietly) and come back to `redirectUri` with a code. */
export async function authorizationUrl(endpoints: Endpoints, provider: Provider, flow: Flow, redirectUri: string, purpose: Purpose): Promise<string> {
  const url = new URL(endpoints.authorization);
  const set = (name: string, value: string) => url.searchParams.set(name, value);
  set("response_type", "code");
  set("client_id", provider.clientId);
  set("redirect_uri", redirectUri);
  set("scope", "openid profile");
  set("state", flow.state);
  set("nonce", flow.nonce);
  set("code_challenge", await challenge(flow.verifier));
  set("code_challenge_method", "S256");
  if (purpose === "silent") set("prompt", "none");
  if (purpose === "register") {
    set("screen_hint", "signup"); // Auth0 and others; a provider that does not know it ignores it
    if (endpoints.promptCreate) set("prompt", "create");
  }
  return url.toString();
}

/** The address that ends the provider's own session and brings the person back to `returnTo`. */
export function logoutUrl(endpoints: Endpoints, provider: Provider, idToken: string | null, returnTo: string): string | null {
  if (!endpoints.endSession) return null;
  const url = new URL(endpoints.endSession);
  url.searchParams.set("client_id", provider.clientId);
  if (url.pathname.endsWith("/v2/logout")) {
    url.searchParams.set("returnTo", returnTo); // Auth0's own logout
  } else {
    url.searchParams.set("post_logout_redirect_uri", returnTo);
    if (idToken) url.searchParams.set("id_token_hint", idToken);
  }
  return url.toString();
}

function decodePayload(token: string): Record<string, unknown> {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) throw new OidcError("The sign-in answer was not understood.");
  try {
    const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (isRecord(payload)) return payload;
  } catch {
    // falls through to the error below
  }
  throw new OidcError("The sign-in answer was not understood.");
}

function nameOf(claims: Record<string, unknown>): string | null {
  for (const key of ["preferred_username", "nickname", "name"]) {
    const value = claims[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 40);
  }
  return null;
}

/**
 * The identity in an ID token received straight from the provider's token endpoint over TLS, which is where OpenID Connect allows
 * skipping the signature check (Core 3.1.3.7); the claims are still checked: issuer, audience, nonce and time. The server checks the
 * signature itself whenever the token is used.
 */
export function identityOf(token: string, provider: Provider, nonce: string, now: number = Date.now() / 1000): Identity {
  const claims = decodePayload(token);
  const audience = claims.aud;
  const audiences = typeof audience === "string" ? [audience] : Array.isArray(audience) ? audience : [];
  const { exp, iat, sub } = claims;
  if (claims.iss !== provider.issuer || !audiences.includes(provider.clientId) || (audiences.length > 1 && claims.azp !== provider.clientId)
      || claims.nonce !== nonce || typeof exp !== "number" || exp <= now || (typeof iat === "number" && iat > now + 300)
      || typeof sub !== "string" || !sub || sub.length > 255) {
    throw new OidcError("The sign-in answer did not check out.");
  }
  return { token, exp, sub, name: nameOf(claims) };
}

/** Trades the code from the address for the ID token. */
export async function exchangeCode(
  endpoints: Endpoints, provider: Provider, flow: Flow, code: string, redirectUri: string, fetcher: typeof fetch = fetch,
): Promise<Identity> {
  const body = new URLSearchParams({
    grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: provider.clientId, code_verifier: flow.verifier,
  });
  const response = await fetcher(endpoints.token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: timeout(),
  });
  if (!response.ok) throw new OidcError("The sign-in service did not accept the answer.");
  const answer: unknown = await response.json();
  if (!isRecord(answer) || typeof answer.id_token !== "string") throw new OidcError("The sign-in service gave no identity.");
  return identityOf(answer.id_token, provider, flow.nonce);
}
