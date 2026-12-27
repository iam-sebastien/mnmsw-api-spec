import { DRILL_PATH } from "./drill";
import { ARCHITECTURE_QUESTIONS } from "./interviewArchitecture";
import { need, type Group, type Question, type Topic, type TopicId } from "./interviewKit";
import { PAGE_TOPIC, PLATFORM_QUESTIONS, overview, platformPageAt } from "./interviewPlatform";
import { RECORD_QUESTIONS } from "./interviewRecords";
import { INVENTORY_PATH } from "./inventory";
import { PLATFORM_PAGES } from "./platform";
import { RUN_PATH } from "./run";

/**
 * Questions an interviewer would ask about this platform, each answered in the wording of the page that already says it.
 * The questions are the only new words: every answer is a string imported from the content file of the page it comes from
 * (platform.ts, architecture.ts, infrastructure.ts, run.ts, admission.ts, drill.ts, inventory.ts), with the files and pages
 * that back it. So an answer cannot say more than its page does, a limit that page states comes with the answer, and a page
 * that changes changes its answer. content/interview.test.ts checks that each answer still contains its source's text.
 *
 * The lists are in interviewPlatform.ts, interviewArchitecture.ts and interviewRecords.ts; this file puts them on the shelf.
 */
export const INTERVIEW_PATH = "/interview";

export type { Group, Question, Topic, TopicId };
export { overview, platformPageAt };

/** Every book: the four platform pages, then the map, the run, the restore drill and the application list. */
const BOOKS: Topic[] = [
  ...PLATFORM_PAGES.map((page): Topic => ({ id: PAGE_TOPIC[page.path], label: page.navLabel, href: page.path, page: `The ${page.navLabel} page` })),
  { id: "architecture", label: "Architecture", href: "/architecture", page: "The architecture map" },
  { id: "run", label: "One real run", href: RUN_PATH, page: "The pipeline run" },
  { id: "backup", label: "Backup & restore", href: DRILL_PATH, page: "The restore drill" },
  { id: "inventory", label: "Argo CD inventory", href: INVENTORY_PATH, page: "The application list" },
];

/** The shelf's headings. A book is under exactly one; the order here is the order of the shelf, the lists and the flashcards. */
export const GROUPS: Group[] = [
  { id: "platform", label: "Platform", line: "How the cluster is built, laid out and watched.", topics: ["kubernetes", "architecture", "observability"] },
  { id: "delivery", label: "Delivery", line: "How a change is built, checked and let in.", topics: ["ci-cd", "devsecops"] },
  { id: "records", label: "Records", line: "What was actually run, restored and listed.", topics: ["run", "backup", "inventory"] },
];

export const TOPICS: Topic[] = GROUPS.flatMap((group) => group.topics.map((id) => need(BOOKS.find((book) => book.id === id), `book "${id}"`)));

/** Every question, book by book in the shelf's order. */
export const QUESTIONS: Question[] = TOPICS.flatMap((topic) => [...PLATFORM_QUESTIONS, ...ARCHITECTURE_QUESTIONS, ...RECORD_QUESTIONS].filter((question) => question.topic === topic.id));

export function topicOf(question: Question): Topic {
  return need(TOPICS.find((topic) => topic.id === question.topic), `book "${question.topic}"`);
}

export function questionsFor(topic: TopicId): Question[] {
  return QUESTIONS.filter((question) => question.topic === topic);
}

/** The questions whose wording, answer or limit contains every word typed, in any case. An empty search matches them all. */
export function matching(search: string, questions: Question[] = QUESTIONS): Question[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return questions;
  return questions.filter((question) => {
    const text = [question.question, ...question.answer, question.limit ?? ""].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** What the page lets a visitor narrow the questions by: words, one book, and only those whose page states a limit. */
export interface Filters {
  search: string;
  topic: TopicId | "all";
  limitOnly: boolean;
}

export const NO_FILTERS: Filters = { search: "", topic: "all", limitOnly: false };

/** The words are searched in every view; the others narrow what the words found. */
export function filtered(filters: Filters, questions: Question[] = QUESTIONS): Question[] {
  return matching(filters.search, questions).filter(
    (question) => (filters.topic === "all" || question.topic === filters.topic) && (!filters.limitOnly || question.limit !== undefined),
  );
}

export interface InterviewStats {
  questions: number;
  topics: number;
  /** Different public files and pages linked from the answers. */
  sources: number;
}

export function interviewStats(): InterviewStats {
  const links = new Set(QUESTIONS.flatMap((question) => [...question.sources, ...(question.follow ? [question.follow] : [])].map((link) => link.href)));
  return { questions: QUESTIONS.length, topics: TOPICS.length, sources: links.size };
}
