import { useSyncExternalStore } from "react";
import { useAccountsEnabled } from "@/account/enabled";
import { SIGN_IN_PATH, SIGN_UP_PATH } from "@/account/links";
import { accountSnapshot, endSession, subscribeAccount } from "@/library/session";
import { AccountLink } from "./AccountLink";
import "@/styles/account.css";

const current = (path: string) => (window.location.pathname.replace(/\/+$/, "") === path ? "page" : undefined);

/**
 * Sign in and Create account for visitors, in the bar; once signed in, the user name and Sign out. Nothing at all until the site says it
 * offers accounts (account/enabled.ts), and nothing here asks the sign-in provider anything until a person reaches for a link: the two
 * links (AccountLink) go straight to the provider's page on a click, and to the site's own pages (pages/AuthPage.tsx), which do the
 * same, otherwise. A signed-in browser is known from the hint in its storage, and the provider's answer is read before any page is
 * drawn (main.tsx), not here.
 */
export function AccountControls() {
  const enabled = useAccountsEnabled();
  const view = useSyncExternalStore(subscribeAccount, accountSnapshot, () => "out");
  if (!enabled) return null;

  if (view.startsWith("in:")) {
    const name = view.slice(3);
    return (
      <div className="nav-account">
        <span className="nav-who" title={name ? `Signed in as ${name}` : undefined}>
          <span className="acct-hidden">Signed in{name ? " as " : ""}</span>
          {name ? <span className="nav-who__name">{name}</span> : <span className="nav-who__name" aria-hidden="true">Signed in</span>}
        </span>
        <button type="button" className="acct-btn" onClick={() => void endSession()}>Sign out</button>
      </div>
    );
  }
  return (
    <div className="nav-account">
      <AccountLink way="signin" className="acct-btn acct-btn--plain" current={current(SIGN_IN_PATH)}>Sign in</AccountLink>
      <AccountLink way="signup" className="acct-btn" current={current(SIGN_UP_PATH)}>Create account</AccountLink>
    </div>
  );
}
