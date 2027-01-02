import { useEffect, useState } from "react";
import { forgetProviderAnswer, visitorProvider } from "./provider";

let known: Promise<boolean> | null = null;

/**
 * Whether this site offers visitor accounts: the server says so (ACCOUNTS_ENABLED, served as `accounts` by /api/config) and names a
 * sign-in provider for visitors (account/provider.ts). Asked once for each page. Until the provider and the account service are ready
 * the answer is no, and the site shows no Sign in or Create account and sends nothing anywhere.
 */
export function accountsEnabled(fetcher: typeof fetch = fetch): Promise<boolean> {
  known ??= visitorProvider(fetcher).then((provider) => provider !== null);
  return known;
}

/** Forgets the answer, for tests. */
export function forgetAccountsAnswer() {
  known = null;
  forgetProviderAnswer();
}

export function useAccountsEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let live = true;
    void accountsEnabled().then((on) => {
      if (live && on) setEnabled(true);
    });
    return () => {
      live = false;
    };
  }, []);
  return enabled;
}
