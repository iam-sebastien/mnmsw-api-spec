/**
 * A browser that holds a real-looking sign-in, for a test that goes through the actual session code instead of replacing it: the hint in
 * local storage and the identity in the tab's storage (the keys library/session.ts reads). `signOutForTest` puts the browser back as it was.
 */
const HINT = "bashdojo.library.signin";
const SESSION = "bashdojo.oidc.session";

export function signInForTest(name = "Ada", token = "test-token") {
  window.localStorage.setItem(HINT, "1");
  window.sessionStorage.setItem(SESSION, JSON.stringify({ token, exp: Math.floor(Date.now() / 1000) + 3600, sub: "test|ada", name }));
}

export function signOutForTest() {
  window.localStorage.removeItem(HINT);
  window.sessionStorage.removeItem(SESSION);
}
