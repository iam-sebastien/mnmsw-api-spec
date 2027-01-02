import { discover } from "@/library/oidc";
import { beginRegistration, beginSignIn } from "@/library/session";
import { nextOf } from "./links";
import { visitorProvider } from "./provider";

export type Way = "signin" | "signup";

/**
 * Sends the browser to the provider's own page to sign in or to make an account, coming back to `next`, and does not wait for the site's
 * /signin or /signup page to draw first. False when it could not (this site has no accounts, or the provider could not be reached): the
 * caller then falls back to that page, which says what happened.
 */
export async function startAccountPage(way: Way, next: string, replace = false): Promise<boolean> {
  try {
    return await (way === "signin" ? beginSignIn : beginRegistration)(next, replace);
  } catch {
    return false;
  }
}

/** The page an account link's address brings a person back to (its `?next=`), already made safe. */
export function nextOfLink(href: string): string {
  const query = href.indexOf("?");
  return query < 0 ? "/" : nextOf(href.slice(query));
}

/**
 * On the way to a click (the pointer over a link, the keyboard on it, a finger down), has the provider describe itself, so that the click
 * itself finds nothing left to wait for. It is never done earlier: a visitor who does not reach for a sign-in link costs the provider nothing.
 */
export function warmProvider(): void {
  void visitorProvider().then((provider) => provider && discover(provider)).catch(() => undefined);
}
