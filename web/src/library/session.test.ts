import { beforeEach, describe, expect, it, vi } from "vitest";

const HINT = "bashdojo.library.signin";
const SESSION = "bashdojo.oidc.session";
const FLOW = "bashdojo.oidc.flow";
const SILENT = "bashdojo.oidc.silent";
const PROVIDER = { issuer: "https://idp.example/", clientId: "site-client" };
const ENDPOINTS = { authorization: "https://idp.example/authorize", token: "https://idp.example/token", endSession: "https://idp.example/logout", promptCreate: false };
const later = (seconds: number) => Date.now() / 1000 + seconds;
const identity = (more: Record<string, unknown> = {}) => ({ token: "id-token", exp: later(600), sub: "auth0|abc", name: "ada", ...more });

// The module keeps one sign-in answer for the page, so each test starts with a fresh copy of it, and of the parts it leans on.
async function load() {
  vi.resetModules();
  vi.doMock("@/account/provider", () => ({ visitorProvider: vi.fn().mockResolvedValue(PROVIDER) }));
  vi.doMock("./navigate", () => ({ go: vi.fn() }));
  vi.doMock("./oidc", async (original) => ({
    ...(await original<typeof import("./oidc")>()),
    discover: vi.fn().mockResolvedValue(ENDPOINTS),
    authorizationUrl: vi.fn(async (_e, _p, _f, _r, purpose: string) => `https://idp.example/authorize?purpose=${purpose}`),
    exchangeCode: vi.fn().mockResolvedValue(identity()),
    logoutUrl: vi.fn().mockReturnValue("https://idp.example/logout?bye"),
  }));
  const session = await import("./session");
  const oidc = await import("./oidc");
  const provider = await import("@/account/provider");
  const nav = await import("./navigate");
  return { ...session, oidc: vi.mocked(oidc), provider: vi.mocked(provider), go: vi.mocked(nav.go) };
}

const storedFlow = () => JSON.parse(window.sessionStorage.getItem(FLOW)!) as Record<string, unknown>;
const putFlow = (more: Record<string, unknown> = {}) =>
  window.sessionStorage.setItem(FLOW, JSON.stringify({ state: "s-1", nonce: "n-1", verifier: "v-1", returnTo: "/books/notebook", silent: false, at: Date.now(), ...more }));
const at = (path: string) => window.history.replaceState({}, "", path);

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  at("/");
});

describe("a visitor who has not signed in", () => {
  it("never touches the provider", async () => {
    const { resumeSession, provider, oidc, go } = await load();
    expect(await resumeSession()).toBeNull();
    expect(provider.visitorProvider).not.toHaveBeenCalled();
    expect(oidc.discover).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });

  it("is shown as signed out", async () => {
    const { accountSnapshot, hasSignedInBefore } = await load();
    expect(accountSnapshot()).toBe("out");
    expect(hasSignedInBefore()).toBe(false);
  });
});

describe("pressing Sign in or Create account", () => {
  it("sends the person to the provider and notes what it needs to finish when they come back", async () => {
    at("/books/notebook?shelf=2");
    const { beginSignIn, go, oidc, accountSnapshot } = await load();
    expect(await beginSignIn()).toBe(true);
    expect(oidc.authorizationUrl).toHaveBeenCalledWith(ENDPOINTS, PROVIDER, expect.anything(), "http://localhost:3000/", "signin");
    expect(go).toHaveBeenCalledWith("https://idp.example/authorize?purpose=signin");
    expect(storedFlow()).toMatchObject({ returnTo: "/books/notebook?shelf=2", silent: false });
    // Not signed in until the provider has answered: a refused or cancelled attempt must not show as a sign-in.
    expect(window.localStorage.getItem(HINT)).toBeNull();
    expect(accountSnapshot()).toBe("out");
  });

  it("comes back to the page it is told to (the site's own sign-in page passes `next`), and to no other address", async () => {
    at("/signin?next=%2Fprogress");
    const { beginSignIn, beginRegistration } = await load();
    await beginSignIn("/progress");
    expect(storedFlow()).toMatchObject({ returnTo: "/progress" });
    await beginRegistration("/books/notebook?shelf=2");
    expect(storedFlow()).toMatchObject({ returnTo: "/books/notebook?shelf=2" });
    await beginSignIn("https://evil.example/");
    expect(storedFlow()).toMatchObject({ returnTo: "/" });
    await beginSignIn("//evil.example");
    expect(storedFlow()).toMatchObject({ returnTo: "/" });
  });

  it("can take the provider's page into this page's place in the history, so Back does not return to a page that only sends people on", async () => {
    const { beginSignIn, beginRegistration, go } = await load();
    await beginSignIn("/books", true);
    expect(go).toHaveBeenLastCalledWith("https://idp.example/authorize?purpose=signin", true);
    await beginRegistration("/books", true);
    expect(go).toHaveBeenLastCalledWith("https://idp.example/authorize?purpose=register", true);
    await beginSignIn("/books");
    expect(go).toHaveBeenLastCalledWith("https://idp.example/authorize?purpose=signin");
  });

  it("asks for the sign-up screen to make an account", async () => {
    const { beginRegistration, oidc, go } = await load();
    expect(await beginRegistration()).toBe(true);
    expect(oidc.authorizationUrl).toHaveBeenCalledWith(ENDPOINTS, PROVIDER, expect.anything(), expect.any(String), "register");
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("does nothing, and says so, when the site has no sign-in", async () => {
    const { beginSignIn, provider, go } = await load();
    provider.visitorProvider.mockResolvedValue(null);
    expect(await beginSignIn()).toBe(false);
    expect(go).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(FLOW)).toBeNull();
  });

  it("does not leave when the provider cannot be used, and does not keep a record of a sign-in that never began", async () => {
    const { beginSignIn, oidc, go } = await load();
    oidc.discover.mockRejectedValue(new Error("offline"));
    await expect(beginSignIn()).rejects.toThrow();
    expect(go).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(FLOW)).toBeNull();
  });
});

describe("coming back from the provider", () => {
  it("is recognised only on the home page, with an answer in the address, for a sign-in this tab started", async () => {
    const { isReturning } = await load();
    at("/?state=s-1&code=abc");
    expect(isReturning()).toBe(false); // nothing was started here
    putFlow();
    expect(isReturning()).toBe(true);
    at("/?state=s-1&error=access_denied");
    expect(isReturning()).toBe(true);
    at("/?state=s-1");
    expect(isReturning()).toBe(false);
    at("/?code=abc");
    expect(isReturning()).toBe(false);
    at("/books?state=s-1&code=abc");
    expect(isReturning()).toBe(false);
  });

  it("finishes the sign-in, keeps the identity for this tab, and sends the person back to where they were", async () => {
    const { finishReturn, oidc, accountSnapshot, resumeSession, provider } = await load();
    putFlow();
    at("/?state=s-1&code=the-code");
    expect(await finishReturn()).toBe("/books/notebook");
    expect(oidc.exchangeCode).toHaveBeenCalledWith(ENDPOINTS, PROVIDER, expect.objectContaining({ state: "s-1", verifier: "v-1" }), "the-code", "http://localhost:3000/");
    expect(window.localStorage.getItem(HINT)).toBe("1");
    expect(JSON.parse(window.sessionStorage.getItem(SESSION)!)).toMatchObject({ sub: "auth0|abc", name: "ada" });
    expect(window.sessionStorage.getItem(FLOW)).toBeNull();
    expect(accountSnapshot()).toBe("in:ada");
    // The next page of this tab asks nobody.
    provider.visitorProvider.mockClear();
    const session = await resumeSession();
    expect(session).toMatchObject({ subject: "auth0|abc", name: "ada" });
    expect(await session!.token()).toBe("id-token");
    expect(provider.visitorProvider).not.toHaveBeenCalled();
  });

  it("ignores an answer it did not ask for, or that has gone stale", async () => {
    const { finishReturn, oidc, accountSnapshot } = await load();
    at("/?state=s-1&code=x");
    expect(await finishReturn()).toBe("/"); // no sign-in was started
    putFlow();
    at("/?state=another&code=x");
    expect(await finishReturn()).toBe("/");
    putFlow({ at: Date.now() - 11 * 60 * 1000 });
    at("/?state=s-1&code=x");
    expect(await finishReturn()).toBe("/");
    expect(oidc.exchangeCode).not.toHaveBeenCalled();
    expect(accountSnapshot()).toBe("out");
    expect(window.sessionStorage.getItem(FLOW)).toBeNull(); // a record is used once
  });

  it("uses a record once: the same answer cannot be replayed", async () => {
    const { finishReturn, oidc } = await load();
    putFlow();
    at("/?state=s-1&code=x");
    await finishReturn();
    await finishReturn();
    expect(oidc.exchangeCode).toHaveBeenCalledTimes(1);
  });

  it("leaves the person signed out, back where they were, when the provider refused or they cancelled", async () => {
    const { finishReturn, oidc, accountSnapshot } = await load();
    putFlow();
    at("/?state=s-1&error=access_denied");
    expect(await finishReturn()).toBe("/books/notebook");
    expect(oidc.exchangeCode).not.toHaveBeenCalled();
    expect(accountSnapshot()).toBe("out");
  });

  it("leaves the person signed out when the answer does not check out", async () => {
    const { finishReturn, oidc, accountSnapshot } = await load();
    oidc.exchangeCode.mockRejectedValue(new Error("nonce"));
    putFlow();
    at("/?state=s-1&code=x");
    expect(await finishReturn()).toBe("/books/notebook");
    expect(accountSnapshot()).toBe("out");
    expect(window.sessionStorage.getItem(SESSION)).toBeNull();
  });

  it("only ever returns a path on this site", async () => {
    const { finishReturn } = await load();
    putFlow({ returnTo: "https://evil.example/" });
    at("/?state=s-1&error=x");
    expect(await finishReturn()).toBe("/");
    putFlow({ returnTo: "//evil.example" });
    expect(await finishReturn()).toBe("/");
  });
});

describe("a tab that signed in earlier", () => {
  it("answers at once with the token it holds, and hands out the token only while it is good for half a minute", async () => {
    window.localStorage.setItem(HINT, "1");
    window.sessionStorage.setItem(SESSION, JSON.stringify(identity()));
    const { resumeSession, provider, go } = await load();
    const session = (await resumeSession())!;
    expect(await session.token()).toBe("id-token");
    expect(provider.visitorProvider).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
    window.sessionStorage.setItem(SESSION, JSON.stringify(identity({ exp: later(20) })));
    expect(await session.token()).toBeNull();
  });

  it("treats a token that has run out, or is not what this code wrote, as no sign-in in this tab", async () => {
    window.localStorage.setItem(HINT, "1");
    for (const bad of [JSON.stringify(identity({ exp: later(-5) })), "not json", JSON.stringify({ token: 5 }), JSON.stringify(null)]) {
      window.sessionStorage.setItem(SESSION, bad);
      const { accountSnapshot } = await load();
      expect(accountSnapshot()).toBe("in:");
      expect(window.sessionStorage.getItem(SESSION)).toBeNull();
    }
  });

  it("is signed out here once it is signed out anywhere in this browser", async () => {
    window.localStorage.setItem(HINT, "1");
    window.sessionStorage.setItem(SESSION, JSON.stringify(identity()));
    const { accountSnapshot, subscribeAccount, forgetSession } = await load();
    expect(accountSnapshot()).toBe("in:ada");
    const heard = vi.fn();
    subscribeAccount(heard);
    window.localStorage.removeItem(HINT);
    expect(accountSnapshot()).toBe("out");
    expect(window.sessionStorage.getItem(SESSION)).not.toBeNull();
    forgetSession();
    expect(window.sessionStorage.getItem(SESSION)).toBeNull();
    expect(heard).toHaveBeenCalled();
  });
});

describe("a new tab in a browser that signed in earlier", () => {
  it("asks the provider quietly, once, and leaves the page on its way", async () => {
    window.localStorage.setItem(HINT, "1");
    at("/progress");
    const { resumeSession, go, oidc } = await load();
    const pending = resumeSession();
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith("https://idp.example/authorize?purpose=silent"));
    expect(oidc.authorizationUrl).toHaveBeenCalledWith(ENDPOINTS, PROVIDER, expect.anything(), expect.any(String), "silent");
    expect(storedFlow()).toMatchObject({ silent: true, returnTo: "/progress" });
    expect(resumeSession()).toBe(pending); // one try for each page
    expect(await Promise.race([pending, new Promise((resolve) => setTimeout(() => resolve("still waiting"), 30))])).toBe("still waiting");
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("does not go round in circles: a second quiet ask within half a minute gives up and signs out", async () => {
    window.localStorage.setItem(HINT, "1");
    window.sessionStorage.setItem(SILENT, String(Date.now() - 5000));
    const { resumeSession, go, accountSnapshot } = await load();
    expect(await resumeSession()).toBeNull();
    expect(go).not.toHaveBeenCalled();
    expect(accountSnapshot()).toBe("out");
  });

  it("is signed out after all when the provider has no session for it", async () => {
    window.localStorage.setItem(HINT, "1");
    putFlow({ silent: true });
    const { finishReturn, accountSnapshot } = await load();
    at("/?state=s-1&error=login_required");
    expect(await finishReturn()).toBe("/books/notebook");
    expect(accountSnapshot()).toBe("out");
  });

  it("carries on as a visitor when the provider cannot be reached", async () => {
    window.localStorage.setItem(HINT, "1");
    const { resumeSession, oidc, accountSnapshot } = await load();
    oidc.discover.mockRejectedValue(new Error("offline"));
    expect(await resumeSession()).toBeNull();
    expect(accountSnapshot()).toBe("out");
  });
});

describe("signing out", () => {
  it("forgets the sign-in here and sends the person to the provider's logout with the token to name who", async () => {
    window.localStorage.setItem(HINT, "1");
    window.sessionStorage.setItem(SESSION, JSON.stringify(identity()));
    const { endSession, go, oidc, accountSnapshot } = await load();
    await endSession();
    expect(oidc.logoutUrl).toHaveBeenCalledWith(ENDPOINTS, PROVIDER, "id-token", "http://localhost:3000/");
    expect(go).toHaveBeenCalledWith("https://idp.example/logout?bye");
    expect(window.sessionStorage.getItem(SESSION)).toBeNull();
    expect(accountSnapshot()).toBe("out");
  });

  it("still signs out here, and goes home, when the provider has no logout or cannot be reached", async () => {
    window.localStorage.setItem(HINT, "1");
    const { endSession, go, oidc } = await load();
    oidc.logoutUrl.mockReturnValue(null);
    await endSession();
    expect(go).toHaveBeenLastCalledWith("http://localhost:3000/");
    window.localStorage.setItem(HINT, "1");
    oidc.discover.mockRejectedValue(new Error("offline"));
    await endSession();
    expect(go).toHaveBeenLastCalledWith("http://localhost:3000/");
    expect(window.localStorage.getItem(HINT)).toBeNull();
  });
});
