import { useEffect, useState, useSyncExternalStore } from "react";
import { useAccountsEnabled } from "@/account/enabled";
import { deleteSavedCopy, resumeSaving, startAccountSync, useSyncStatus } from "@/account/runner";
import { SIGN_IN_PATH, SIGN_UP_PATH, accountHref } from "@/account/links";
import { accountSnapshot, subscribeAccount } from "@/library/session";
import "@/styles/account.css";

const clock = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * The one line on the notes and progress pages about where they are kept. Where the site offers accounts it starts the saving for a
 * browser that has signed in before, and says what is true now: kept here only (with the way to sign in), being saved, saved (and the
 * way to delete the saved copy), switched off, or not saved because something failed. Nothing where the site offers no accounts.
 */
export function AccountNote({ what }: { what: string }) {
  const enabled = useAccountsEnabled();
  const view = useSyncExternalStore(subscribeAccount, accountSnapshot, () => "out");
  const status = useSyncStatus();
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (enabled) void startAccountSync();
  }, [enabled]);

  if (!enabled) return null;

  const resume = () => {
    setProblem("");
    resumeSaving().catch(() => setProblem("Saving could not start. Try again in a moment."));
  };
  const remove = async () => {
    if (!window.confirm(`Delete the copy of your ${what} saved to your account? What is in this browser stays. Another device signed in to this account may save its copy again.`)) return;
    setProblem((await deleteSavedCopy()) ?? "");
  };

  if (view === "out") {
    return (
      <section className="acct-note acct-note--quiet" aria-label="Saving to an account">
        <p>Your {what} are kept in this browser only. Sign in to keep them on your other devices too.</p>
        <div className="acct-note__actions">
          <a className="acct-btn" href={accountHref(SIGN_IN_PATH)}>Sign in</a>
          <a className="acct-btn" href={accountHref(SIGN_UP_PATH)}>Create account</a>
        </div>
      </section>
    );
  }
  if (status.phase === "failed") {
    return <section className="acct-note acct-note--problem" aria-label="Saving to an account"><p role="alert">{status.message}</p></section>;
  }
  if (status.phase === "paused") {
    return (
      <section className="acct-note acct-note--quiet" aria-label="Saving to an account">
        <p>Saving your {what} to your account is off. They stay in this browser.</p>
        <div className="acct-note__actions"><button type="button" className="acct-btn" onClick={resume}>Save to my account again</button></div>
        {problem && <p role="alert">{problem}</p>}
      </section>
    );
  }
  const saved = status.phase === "synced";
  return (
    <section className="acct-note" aria-label="Saving to an account">
      <p role="status">
        {saved ? `Saved to your account at ${clock(status.at)}, and kept in this browser. Your study files and your place in a book stay in this browser only.`
          : status.phase === "syncing" ? "Saving to your account…" : "Checking your sign-in…"}
      </p>
      {saved && <div className="acct-note__actions"><button type="button" className="acct-btn acct-btn--plain" onClick={() => void remove()}>Delete saved copy</button></div>}
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
