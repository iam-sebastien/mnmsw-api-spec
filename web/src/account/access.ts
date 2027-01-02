import { useEffect, useState } from "react";
import { BOOKS_PATH } from "@/content/books";
import { bookIdOfReadPath } from "@/content/bookshelf";
import { resumeSession } from "@/library/session";
import { SIGN_IN_ENDED } from "@/library/signInEnded";
import { isSnapshot } from "@/snapshot";
import { bookOfPath, readerOfPath } from "@/study/books";
import { STUDY_PATH } from "@/study/routes";
import { accountsEnabled } from "./enabled";

/** The parts of the site that open only to someone signed in: the Books shelves (and each book), the interview questions (and each book of them) and Explore environment. */
export type Section = "books" | "study" | "environment";

const ENVIRONMENT_PATH = "/environment";

/**
 * The part of the site an address belongs to, or nothing for a page that anyone may read. The notebook (/books/notebook) and the progress
 * page are a visitor's own notes and ticks, kept in their own browser, and stay open to everyone.
 */
export function sectionOf(path: string): Section | undefined {
  if (path === BOOKS_PATH || bookIdOfReadPath(path) !== undefined) return "books";
  if (path === STUDY_PATH || bookOfPath(path) !== undefined || readerOfPath(path) !== undefined) return "study";
  if (path === ENVIRONMENT_PATH) return "environment";
  return undefined;
}

/**
 * What a page of a part of the site may show: the page (`open`), a moment's wait while the sign-in this browser made earlier is picked up
 * (`checking`), the invitation to sign in (`sign-in`), the same once a sign-in that was held has ended while the page was open (`ended`: the
 * server refused it, or its token ran out), or the notice that this part is not open (`closed`: the site takes no sign-ins right now, and nobody
 * could get past a wall that has no door). A saved copy of the site (snapshot.ts) has no accounts, no library and no questions to send, so
 * the Books and the questions are closed there. Explore environment is not: a saved copy shows its four services by name only, with no
 * address to keep back and the screenshots of each (snapshot.ts, SolisHero), and it is the page that copy is made to carry.
 */
export type Access = "checking" | "open" | "sign-in" | "ended" | "closed";

export function useAccess(section: Section | undefined): Access {
  const needed = section !== undefined && !isSnapshot();
  const [access, setAccess] = useState<Access>("checking");

  useEffect(() => {
    if (!needed) return;
    const end = () => setAccess((now) => (now === "open" ? "ended" : now));
    window.addEventListener(SIGN_IN_ENDED, end);
    return () => window.removeEventListener(SIGN_IN_ENDED, end);
  }, [needed]);

  useEffect(() => {
    if (!needed) return;
    let live = true;
    void (async () => {
      const session = await resumeSession();
      if (!live) return;
      if (session) return setAccess("open");
      const on = await accountsEnabled();
      if (live) setAccess(on ? "sign-in" : "closed");
    })().catch(() => live && setAccess("closed"));
    return () => {
      live = false;
    };
  }, [needed]);

  if (section !== undefined && section !== "environment" && isSnapshot()) return "closed";
  return needed ? access : "open";
}
