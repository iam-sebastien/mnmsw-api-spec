import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { visitorProvider, type Provider } from "@/account/provider";
import { SIGN_IN_PATH, SIGN_UP_PATH, accountHref, nextOf } from "@/account/links";
import { PageHead } from "@/components/page/parts";
import { accountSnapshot, beginRegistration, beginSignIn, endSession, subscribeAccount } from "@/library/session";
import "@/styles/pages.css";
import "@/styles/auth.css";

type Mode = "signin" | "signup";

const WORDS = {
  signin: {
    label: "Sign in", title: "Sign in to your", em: "account",
    note: "Your notes and progress follow you to every device you sign in on.",
    action: "Continue to sign in", opening: "Opening the sign-in page…", verb: "enter",
    other: { text: "New here?", link: "Create an account", page: SIGN_UP_PATH },
  },
  signup: {
    label: "Create account", title: "Create your", em: "account",
    note: "An account saves your notes and progress, so you can pick them up on any device.",
    action: "Continue to create account", opening: "Opening the sign-up page…", verb: "choose",
    other: { text: "Already have an account?", link: "Sign in", page: SIGN_IN_PATH },
  },
} as const;

const hostOf = (provider: Provider) => {
  try {
    return new URL(provider.issuer).host;
  } catch {
    return "";
  }
};

function Frame({ title, em, note, panel, keeps }: { title: string; em: string; note: string; panel: ReactNode; keeps?: ReactNode }) {
  return (
    <main className="pf shell auth">
      <div className="auth__head"><PageHead title={title} em={em} note={note} /></div>
      {panel}
      {keeps}
    </main>
  );
}

/**
 * /signin and /signup: the way to the provider's page. The provider's page is where the email and password are typed (so this site never
 * sees a password), and these addresses send a person there at once, to come back to the page named by `?next=` (account/links.ts makes
 * that address safe); the provider's page takes this one's place in the history, so Back does not return here and start over. What a
 * person reads here is therefore what is left: the moment while the provider is asked and, when it could not be reached or the Back
 * button shows this page again, what an account is for and a button to try by hand. A signed-in browser is told so, and a site with no
 * accounts says so.
 */
export function AuthPage({ mode }: { mode: Mode }) {
  const words = WORDS[mode];
  const keepsId = useId();
  const [provider, setProvider] = useState<Provider | null | undefined>(undefined);
  const view = useSyncExternalStore(subscribeAccount, accountSnapshot, () => "out");
  const [phase, setPhase] = useState<"idle" | "starting" | "failed">("idle");
  const next = nextOf(window.location.search);
  const submit = useRef<HTMLButtonElement>(null);
  const started = useRef(false);

  useEffect(() => {
    let live = true;
    void visitorProvider().then((found) => live && setProvider(found));
    return () => {
      live = false;
    };
  }, []);

  // The button is switched off while the attempt starts, which takes the keyboard's place from it: give it back when the attempt failed.
  useEffect(() => {
    if (phase === "failed") submit.current?.focus();
  }, [phase]);

  // The Back button can bring this page back as it was left, with the button still busy: by hand from there, not by itself again.
  useEffect(() => {
    const back = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      started.current = false;
      setPhase("idle");
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  const attempt = useCallback(async (replace: boolean) => {
    started.current = true;
    setPhase("starting");
    let went = false;
    try {
      // On success the page is on its way to the provider, so the button stays busy until it has gone.
      went = await (mode === "signin" ? beginSignIn : beginRegistration)(next, replace);
    } catch {
      went = false;
    }
    if (!went) {
      started.current = false;
      setPhase("failed");
    }
  }, [mode, next]);

  // Arriving here is asking to go on: start as soon as the provider is known, once.
  useEffect(() => {
    if (provider && !view.startsWith("in:") && !started.current) void attempt(true);
  }, [provider, view, attempt]);

  const submitByHand = (event: FormEvent) => {
    event.preventDefault();
    if (!started.current && provider) void attempt(false);
  };

  if (provider === null) {
    return (
      <Frame title="Accounts are" em="not open" note="This site does not offer accounts right now. Your notes and progress stay in this browser."
        panel={<div className="auth__panel"><a className="button button-quiet" href="/">Back to the home page</a></div>} />
    );
  }

  if (view.startsWith("in:")) {
    const name = view.slice(3);
    return (
      <Frame title="You are" em="signed in" note={name ? `Signed in as ${name}.` : "This browser is signed in."}
        panel={(
          <div className="auth__panel">
            <a className="button button-primary" href={next}>{next === "/" ? "Continue to the home page" : "Continue"}</a>
            <button type="button" className="button button-quiet" onClick={() => void endSession()}>Sign out</button>
          </div>
        )} />
    );
  }

  const busy = phase === "starting";
  const host = provider ? hostOf(provider) : "";
  return (
    <Frame title={words.title} em={words.em} note={words.note}
      panel={(
        <form className="auth__panel" aria-label={words.label} onSubmit={submitByHand}>
          {phase === "failed" && (
            <p className="auth__problem" role="alert">The sign-in service could not be reached, so nothing started. Check your connection and try again.</p>
          )}
          <button ref={submit} type="submit" className="button button-primary" disabled={!provider || busy} aria-busy={busy}>
            {busy ? words.opening : phase === "failed" ? "Try again" : words.action}
          </button>
          <p className="auth__note">
            {provider
              ? <>You will {words.verb} your email and password on <b translate="no">{host}</b>. This site never sees your password.</>
              : "Checking the sign-in service…"}
          </p>
          <p className="auth__switch">
            {words.other.text} <a className="text-link" href={accountHref(words.other.page)}>{words.other.link}</a>
          </p>
        </form>
      )}
      keeps={(
        <div className="auth__below">
        {mode === "signup" && (
          <ol className="auth__steps" aria-label="How creating an account works">
            <li><strong>Choose an email and a password</strong><span>On {host ? <b translate="no">{host}</b> : "the provider's page"}. This site never sees the password.</span></li>
            <li><strong>Come straight back</strong><span>You return to the page you were on, signed in.</span></li>
            <li><strong>Keep your work</strong><span>Your notes and progress are saved to the account, for any device you sign in on.</span></li>
          </ol>
        )}
        <section className="auth__keeps" aria-labelledby={keepsId}>
          <h2 id={keepsId}>What an account keeps</h2>
          <ul>
            <li><strong>Notes</strong><span>The ones you write in the Notebook.</span></li>
            <li><strong>Progress</strong><span>The boxes you tick on the learning paths.</span></li>
          </ul>
          <p>Your study files and your place in a book stay in this browser. You can delete what is saved from the Notebook or Progress page.</p>
        </section>
        </div>
      )} />
  );
}
