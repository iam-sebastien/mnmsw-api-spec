import { beforeEach, describe, expect, it, vi } from "vitest";
import { authorizationUrl, discover, exchangeCode, forgetDiscovery, identityOf, logoutUrl, newFlow, safeReturn, type Endpoints } from "./oidc";

const PROVIDER = { issuer: "https://idp.example/", clientId: "site-client" };
const NOW = 1_800_000_000;

const base64Url = (text: string) => btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function jwt(payload: Record<string, unknown>): string {
  return `${base64Url(JSON.stringify({ alg: "RS256", kid: "k1" }))}.${base64Url(JSON.stringify(payload))}.c2lnbmF0dXJl`;
}

const claims = (more: Record<string, unknown> = {}) => ({
  iss: PROVIDER.issuer, aud: PROVIDER.clientId, sub: "auth0|abc", nonce: "n-1", exp: NOW + 600, iat: NOW - 5, nickname: "ada", ...more,
});

const DOCUMENT = {
  issuer: PROVIDER.issuer, authorization_endpoint: "https://idp.example/authorize", token_endpoint: "https://idp.example/oauth/token",
  end_session_endpoint: "https://idp.example/oidc/logout", code_challenge_methods_supported: ["S256", "plain"], prompt_values_supported: ["none", "login"],
};
const answering = (body: unknown, ok = true) => vi.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

const ENDPOINTS: Endpoints = { authorization: "https://idp.example/authorize", token: "https://idp.example/oauth/token", endSession: "https://idp.example/oidc/logout", promptCreate: false };

beforeEach(() => forgetDiscovery());

describe("finding the provider's addresses", () => {
  it("reads its discovery document, with no cookies and no redirects, and keeps the answer for the page", async () => {
    const fetcher = answering(DOCUMENT);
    const endpoints = await discover(PROVIDER, fetcher);
    expect(endpoints).toEqual({ ...ENDPOINTS, promptCreate: false });
    expect(fetcher).toHaveBeenCalledWith("https://idp.example/.well-known/openid-configuration", expect.objectContaining({ credentials: "omit", redirect: "error", cache: "no-store" }));
    await discover(PROVIDER, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("finds the document under a realm path too", async () => {
    const provider = { issuer: "https://idp.example/realms/visitors", clientId: "c" };
    const fetcher = answering({ ...DOCUMENT, issuer: provider.issuer });
    await discover(provider, fetcher);
    expect(fetcher).toHaveBeenCalledWith("https://idp.example/realms/visitors/.well-known/openid-configuration", expect.anything());
  });

  it("notes whether the provider has a sign-up screen", async () => {
    expect((await discover(PROVIDER, answering({ ...DOCUMENT, prompt_values_supported: ["none", "create"] }))).promptCreate).toBe(true);
  });

  it("refuses a provider that is not the one the site is set up for, or does not describe itself properly", async () => {
    const bad: unknown[] = [{ ...DOCUMENT, issuer: "https://evil.example/" }, { ...DOCUMENT, authorization_endpoint: "http://idp.example/authorize" },
      { ...DOCUMENT, token_endpoint: undefined }, { ...DOCUMENT, token_endpoint: "https://u:p@idp.example/t" },
      { ...DOCUMENT, code_challenge_methods_supported: ["plain"] }, null, "x", []];
    for (const body of bad) {
      forgetDiscovery();
      await expect(discover(PROVIDER, answering(body)), JSON.stringify(body)).rejects.toThrow();
    }
  });

  it("does not remember a failure", async () => {
    await expect(discover(PROVIDER, answering({}, false))).rejects.toThrow();
    expect(await discover(PROVIDER, answering(DOCUMENT))).toBeTruthy();
  });

  it("knows Auth0's own logout when the tenant lists none", async () => {
    const provider = { issuer: "https://tenant.eu.auth0.com/", clientId: "c" };
    const { end_session_endpoint: _omitted, ...rest } = DOCUMENT;
    const endpoints = await discover(provider, answering({ ...rest, issuer: provider.issuer }));
    expect(endpoints.endSession).toBe("https://tenant.eu.auth0.com/v2/logout");
    forgetDiscovery();
    expect((await discover(PROVIDER, answering(rest))).endSession).toBeNull();
  });
});

describe("the request that sends a person to sign in", () => {
  const flow = newFlow("/books/notebook", false);
  const ask = async (purpose: "signin" | "register" | "silent", endpoints = ENDPOINTS) =>
    new URL(await authorizationUrl(endpoints, PROVIDER, flow, "https://site.example/", purpose)).searchParams;

  it("asks for an ID token by code with PKCE, for this site's client and the one return address, and for nothing more than the profile", async () => {
    const query = await ask("signin");
    expect(Object.fromEntries(query)).toMatchObject({
      response_type: "code", client_id: "site-client", redirect_uri: "https://site.example/", scope: "openid profile", state: flow.state, nonce: flow.nonce,
      code_challenge_method: "S256",
    });
    expect(query.has("client_secret")).toBe(false);
  });

  it("makes the challenge the way RFC 7636 does (its own worked example)", async () => {
    const known = { ...flow, verifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk" };
    const query = new URL(await authorizationUrl(ENDPOINTS, PROVIDER, known, "https://site.example/", "signin")).searchParams;
    expect(query.get("code_challenge")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("asks for no screen when checking quietly", async () => {
    expect((await ask("silent")).get("prompt")).toBe("none");
  });

  it("asks for the sign-up screen, with the prompt only where the provider says it has one", async () => {
    const plain = await ask("register");
    expect(plain.get("screen_hint")).toBe("signup");
    expect(plain.has("prompt")).toBe(false);
    expect((await ask("register", { ...ENDPOINTS, promptCreate: true })).get("prompt")).toBe("create");
  });

  it("makes a new secret, state and nonce each time, long enough to be unguessable", () => {
    const a = newFlow("/", false);
    const b = newFlow("/", false);
    for (const key of ["state", "nonce", "verifier"] as const) expect(a[key]).not.toBe(b[key]);
    expect(a.verifier.length).toBeGreaterThanOrEqual(43);
    expect(a.verifier.length).toBeLessThanOrEqual(128);
    expect(a.verifier).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.state.length).toBeGreaterThanOrEqual(22);
  });
});

describe("where a person is put back", () => {
  it("is a path on this site, else the home page", () => {
    expect(safeReturn("/books/notebook?tab=2")).toBe("/books/notebook?tab=2");
    expect(safeReturn("/")).toBe("/");
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example/", "javascript:alert(1)", "", "books", "/a b", "/a\nb", 5, null, undefined, `/${"a".repeat(2001)}`]) {
      expect(safeReturn(bad), String(bad)).toBe("/");
    }
  });
});

describe("signing out at the provider", () => {
  it("sends the person to the provider's logout and back to the home page, saying which client and who", () => {
    const url = new URL(logoutUrl(ENDPOINTS, PROVIDER, "the-id-token", "https://site.example/")!);
    expect(url.origin + url.pathname).toBe("https://idp.example/oidc/logout");
    expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: "site-client", post_logout_redirect_uri: "https://site.example/", id_token_hint: "the-id-token" });
  });

  it("uses Auth0's own words for its own logout, and leaves the token out", () => {
    const url = new URL(logoutUrl({ ...ENDPOINTS, endSession: "https://t.auth0.com/v2/logout" }, PROVIDER, "tok", "https://site.example/")!);
    expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: "site-client", returnTo: "https://site.example/" });
  });

  it("has nowhere to send the person when the provider has no logout", () => {
    expect(logoutUrl({ ...ENDPOINTS, endSession: null }, PROVIDER, null, "https://site.example/")).toBeNull();
  });
});

describe("what the ID token says", () => {
  it("is the person's id, name and the time it runs out, when it is for this site and this sign-in", () => {
    expect(identityOf(jwt(claims()), PROVIDER, "n-1", NOW)).toEqual({ token: jwt(claims()), exp: NOW + 600, sub: "auth0|abc", name: "ada" });
  });

  it("prefers the user name, then the nickname, then the name, and shortens a long one", () => {
    expect(identityOf(jwt(claims({ preferred_username: "lovelace" })), PROVIDER, "n-1", NOW).name).toBe("lovelace");
    expect(identityOf(jwt(claims({ nickname: undefined, name: "Ada Lovelace" })), PROVIDER, "n-1", NOW).name).toBe("Ada Lovelace");
    expect(identityOf(jwt(claims({ nickname: undefined })), PROVIDER, "n-1", NOW).name).toBeNull();
    expect(identityOf(jwt(claims({ nickname: "x".repeat(90) })), PROVIDER, "n-1", NOW).name).toHaveLength(40);
    expect(identityOf(jwt(claims({ nickname: "Zoë Ångström 日本" })), PROVIDER, "n-1", NOW).name).toBe("Zoë Ångström 日本");
  });

  it("is refused when it is for another provider, another site, another sign-in, out of date, or has no one in it", () => {
    const bad: Record<string, unknown>[] = [
      { iss: "https://evil.example/" }, { aud: "other-client" }, { aud: ["site-client", "x"] }, { aud: ["site-client", "x"], azp: "x" }, { aud: undefined },
      { nonce: "someone-elses" }, { nonce: undefined }, { exp: NOW - 1 }, { exp: undefined }, { exp: "soon" }, { iat: NOW + 3600 },
      { sub: undefined }, { sub: "" }, { sub: 7 }, { sub: "s".repeat(256) },
    ];
    for (const change of bad) expect(() => identityOf(jwt(claims(change)), PROVIDER, "n-1", NOW), JSON.stringify(change)).toThrow();
    expect(identityOf(jwt(claims({ aud: ["site-client", "x"], azp: "site-client" })), PROVIDER, "n-1", NOW).sub).toBe("auth0|abc");
  });

  it("is refused when it is not a token at all", () => {
    for (const bad of ["", "a.b", "a.b.c.d", "a..c", "a.!!!.c", `a.${base64Url("[1]")}.c`, `a.${base64Url("nope")}.c`]) {
      expect(() => identityOf(bad, PROVIDER, "n-1", NOW), bad).toThrow();
    }
  });
});

describe("trading the code for the ID token", () => {
  const future = Date.now() / 1000 + 600;
  const flow = { ...newFlow("/", false), nonce: "n-1" };

  it("posts the code with the PKCE secret and no client secret, with no cookies, and returns who signed in", async () => {
    const token = jwt(claims({ exp: future, iat: Date.now() / 1000 }));
    const fetcher = answering({ id_token: token, access_token: "ignored" });
    const identity = await exchangeCode(ENDPOINTS, PROVIDER, flow, "the-code", "https://site.example/", fetcher);
    expect(identity.token).toBe(token);
    const [address, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(address).toBe(ENDPOINTS.token);
    expect(init).toMatchObject({ method: "POST", credentials: "omit", redirect: "error", cache: "no-store" });
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      grant_type: "authorization_code", code: "the-code", redirect_uri: "https://site.example/", client_id: "site-client", code_verifier: flow.verifier,
    });
  });

  it("fails when the provider refuses, sends no identity, or sends one that does not check out", async () => {
    await expect(exchangeCode(ENDPOINTS, PROVIDER, flow, "c", "https://site.example/", answering({ error: "invalid_grant" }, false))).rejects.toThrow();
    await expect(exchangeCode(ENDPOINTS, PROVIDER, flow, "c", "https://site.example/", answering({ access_token: "x" }))).rejects.toThrow();
    await expect(exchangeCode(ENDPOINTS, PROVIDER, flow, "c", "https://site.example/", answering({ id_token: jwt(claims({ nonce: "other", exp: future })) }))).rejects.toThrow();
  });
});
