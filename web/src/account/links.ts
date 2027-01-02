import { safeReturn } from "@/library/oidc";

/** The site's own pages in front of the provider's: one to sign in, one to make an account. */
export const SIGN_IN_PATH = "/signin";
export const SIGN_UP_PATH = "/signup";

const ACCOUNT_PAGE = /^\/(?:signin|signup)\/*(?:[?#]|$)/;

/** Whether an address (with or without its query) is one of the two account pages. */
export function isAccountPage(address: string): boolean {
  return ACCOUNT_PAGE.test(address);
}

/** Where a person goes after signing in: a path on this site and never another address, and never one of the two account pages themselves. */
export function afterSignIn(value: unknown): string {
  const path = safeReturn(value);
  return isAccountPage(path) ? "/" : path;
}

/** The address a query asks to come back to (`?next=/books`), already made safe. */
export function nextOf(search: string): string {
  return afterSignIn(new URLSearchParams(search).get("next"));
}

/**
 * The address of the sign-in or sign-up page that brings a person back to the page they are on. On one of the two pages themselves it
 * keeps the page's own `next`, so moving between them does not lose where the person came from. The home page is the default, so it is
 * left out of the address.
 */
export function accountHref(page: typeof SIGN_IN_PATH | typeof SIGN_UP_PATH): string {
  const { pathname, search } = window.location;
  const next = isAccountPage(`${pathname}${search}`) ? nextOf(search) : afterSignIn(`${pathname}${search}`);
  return next === "/" ? page : `${page}?next=${encodeURIComponent(next)}`;
}
