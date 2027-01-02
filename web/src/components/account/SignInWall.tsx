import { PageHead } from "@/components/page/parts";
import type { Access, Section } from "@/account/access";
import { SERVICE_CARDS } from "@/content/architecture";
import { TOTALS } from "@/study/books";
import { AccountLink } from "./AccountLink";
import "@/styles/pages.css";
import "@/styles/auth.css";

const WORDS: Record<Section, { title: string; em: string; note: string; behind: string[] }> = {
  books: {
    title: "Sign in to open the",
    em: "books",
    note: "The books on these shelves are for signed-in visitors. Sign in, or make an account, and you come straight back here.",
    behind: ["PDFs and pictures to read and revise from, each on a shelf.", "A reader of the site's own: a page at a time, with your place kept."],
  },
  study: {
    title: "Sign in to open the",
    em: "interview questions",
    note: "The questions and their answers are for signed-in visitors. Sign in, or make an account, and you come straight back here.",
    behind: [
      `${TOTALS.questions.toLocaleString("en-US")} DevOps and cloud questions in ${TOTALS.books} books, each with an answer.`,
      "Each book can be read through as a book, a page at a time.",
    ],
  },
  environment: {
    title: "Sign in to explore the",
    em: "environment",
    note: "The running platform is for signed-in visitors. Sign in, or make an account, and you come straight back here.",
    behind: [
      `The services the platform runs on, opened from here: ${SERVICE_CARDS.map((service) => service.name).join(", ")}.`,
      "Each then asks for the temporary Keycloak login you were sent.",
    ],
  },
};

const ENDED_NOTE = "Your sign-in has ended. Sign in again to go on reading, and you come straight back here.";

/**
 * What a page of the Books, the interview questions or Explore environment shows to someone who is not signed in: what is behind the sign-in, and the two ways
 * in, each of which goes straight to the provider's page and back to this very page. `note` replaces the lede where the visit has a
 * reason of its own; after a sign-in that ended while the page was open (`ended`) it says so. While the sign-in from an earlier visit is being picked up it shows only that.
 */
export function SignInWall({ section, access, note }: { section: Section; access: Exclude<Access, "open">; note?: string }) {
  if (access === "checking") {
    return <main className="pf shell auth auth--wall"><p className="auth__checking" role="status">Checking your sign-in…</p></main>;
  }
  const words = WORDS[section];
  if (access === "closed") {
    return (
      <main className="pf shell auth auth--wall">
        <div className="auth__head">
          <PageHead title="This part is" em="closed for now" note="It opens to signed-in visitors, and this site is not taking sign-ins right now. Please come back later." />
        </div>
        <div className="auth__panel"><a className="button button-quiet" href="/">Back to the home page</a></div>
      </main>
    );
  }
  return (
    <main className="pf shell auth auth--wall">
      <div className="auth__head"><PageHead title={words.title} em={words.em} note={note ?? (access === "ended" ? ENDED_NOTE : words.note)} /></div>
      <div className="auth__panel">
        <AccountLink way="signin" className="button button-primary">Sign in</AccountLink>
        <AccountLink way="signup" className="button button-quiet">Create account</AccountLink>
        <p className="auth__note">Your email and password are typed on the sign-in provider's page, never on this site.</p>
      </div>
      <section className="auth__keeps" aria-label="What is behind the sign-in">
        <ul>
          {words.behind.map((line) => <li key={line}><span>{line}</span></li>)}
        </ul>
      </section>
    </main>
  );
}
