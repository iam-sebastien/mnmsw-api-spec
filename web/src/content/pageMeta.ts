/**
 * The title and description each page gives a browser tab, a bookmark, a search result and a link preview.
 *
 * Every description repeats something the page itself says, so it makes no claim that the page does not: the four
 * platform pages reuse their own lede, and the rest are one sentence from the page's heading and sections.
 * web/index.html carries the home title and description for visitors and crawlers that never run the script; both are filled from
 * src/brand/brand.json (the Vite plugin), and a test keeps the two equal.
 */
import { BRAND, pageTitle } from "@/brand/brand";
import { BOOKS, TOTALS, bookOfPath, bookPath, bookReaderPath, readerOfPath } from "@/study/books";
import { PROGRESS_PATH, STUDY_PATH } from "@/study/routes";
import { isSnapshot } from "@/snapshot";
import { WALKTHROUGH_PATH, walkthroughReady } from "./walkthrough";
import { INTERVIEW_PATH } from "./interview";
import { BOOKS_PATH } from "./books";
import { SKILLS_PATH } from "./skills";
import { BOOK_SHELVES, bookIdOfReadPath, bookOfReadPath, bookReadPath } from "./bookshelf";
import { NOTEBOOK_PATH } from "./notebook";
import { SIGN_IN_PATH, SIGN_UP_PATH } from "@/account/links";

export interface PageMeta {
  title: string;
  description: string;
}

const SITE = BRAND.name;

export const HOME_META: PageMeta = {
  title: BRAND.homeTitle,
  description: BRAND.description,
};

const PAGES: Record<string, PageMeta> = {
  "/about": {
    title: pageTitle("About"),
    description: "A homelab run like production, in thirty seconds, then each skill with the file that shows it, and a way to get in touch.",
  },
  [SKILLS_PATH]: {
    title: pageTitle("Skills"),
    description: "The tools that DevOps, SRE and platform work run on, each linked to the books on this site that teach them.",
  },
  "/environment": {
    title: pageTitle("Explore environment"),
    description: "Open the platform's real services, such as Argo CD, Jenkins and Grafana, with the temporary login recruiters are sent.",
  },
  [INTERVIEW_PATH]: {
    title: pageTitle("Platform Q&A"),
    description: "Questions an interviewer would ask about this platform, each answered in the words of the page that already says it.",
  },
  [BOOKS_PATH]: {
    title: pageTitle("Books"),
    description: "Kubernetes notes and a course handout as PDFs, each on a shelf and credited to its author, with a shelf for your own notes.",
  },
  [NOTEBOOK_PATH]: {
    title: pageTitle("Your notes"),
    description: "Write notes with a category and tags, search them, and keep them in your own browser; nothing is sent to the server.",
  },
  [SIGN_IN_PATH]: {
    title: pageTitle("Sign in"),
    description: "Sign in to save your notes and learning progress to an account and pick them up on any device.",
  },
  [SIGN_UP_PATH]: {
    title: pageTitle("Create account"),
    description: "Create an account to save your notes and learning progress and pick them up on any device.",
  },
  [STUDY_PATH]: {
    title: pageTitle("Interview Q&A"),
    description: `Browse ${TOTALS.questions.toLocaleString("en-US")} DevOps and cloud interview questions in ${TOTALS.books} books, each with an answer, and keep your own study files beside them.`,
  },
  [PROGRESS_PATH]: {
    title: pageTitle("Your progress"),
    description: "Tick what you understand, can explain, can build and can fix on sixteen learning paths, kept in your own browser.",
  },
  [WALKTHROUGH_PATH]: {
    title: pageTitle("Inside the consoles"),
    description: "Screenshots of the Argo CD, Jenkins and Grafana consoles, taken from the running platform.",
  },
  "/dashboard": {
    title: pageTitle("Operations"),
    description: "Private operations dashboard, available on the tailnet only.",
  },
};

/** What a tab says for an address that is not a page, including "/walkthrough" before it has screenshots and "/dashboard" in a saved copy. */
export const NOT_FOUND_META: PageMeta = {
  title: pageTitle("Page not found"),
  description: "This route is not part of the lab.",
};

/** A book's title cut at a word to fit the room a page title has, with an ellipsis where it was cut. */
function fitted(text: string, room: number): string {
  return text.length <= room ? text : `${text.slice(0, room - 1).replace(/\s+\S*$/, "")}…`;
}

/** The title and description for a route that App has already resolved (aliases applied, trailing slash removed). */
export function pageMeta(path: string): PageMeta {
  if (path === "/") return HOME_META;
  // The two pages App.tsx draws as "not found" while they cannot be shown give the tab the same words, not their own.
  if (path === WALKTHROUGH_PATH && !walkthroughReady()) return NOT_FOUND_META;
  if (path === "/dashboard" && isSnapshot()) return NOT_FOUND_META;
  const page = PAGES[path];
  if (page) return page;
  const book = bookOfPath(path);
  if (book) return { title: pageTitle(`${book.title} questions`), description: `${book.title} interview questions, ${book.count} in all, each with an answer, the companies they were asked at and a filter by level.` };
  const reader = readerOfPath(path);
  if (reader) return { title: pageTitle(`Read ${reader.title} questions`), description: `Read ${reader.title} interview questions as a book: ${reader.count} questions, each with an answer, turned one page at a time.` };
  const shelved = bookOfReadPath(path);
  if (shelved) return { title: pageTitle(fitted(shelved.book.title, 60 - SITE.length - 3)), description: `Read ${shelved.book.title}${shelved.book.author ? `, by ${shelved.book.author}` : ""}, page by page, in the same book reader as the interview questions.` };
  // A book added from the site is not in the seed list: the reader asks the library, so the page only says what it is.
  if (bookIdOfReadPath(path)) return { title: pageTitle("Book"), description: "A book from the library, read a page at a time." };
  return NOT_FOUND_META;
}

/** Every address this file gives a page of its own, before older addresses are resolved: the list the server's page shell is titled from. */
export function pageMetaPaths(): string[] {
  return [
    "/", ...Object.keys(PAGES),
    ...BOOKS.map((book) => bookPath(book.slug)), ...BOOKS.map((book) => bookReaderPath(book.slug)),
    ...BOOK_SHELVES.flatMap((shelf) => shelf.books.map((book) => bookReadPath(book.id))),
  ];
}
