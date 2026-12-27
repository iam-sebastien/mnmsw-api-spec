import type { Evidence } from "./platform";

/**
 * What every question list of the interview page shares: the shape of a topic and of a question, and a few small helpers.
 * The lists themselves (interviewPlatform.ts, interviewArchitecture.ts, interviewRecords.ts) hold the questions; the answers
 * are never written here or there, only imported from the content file of the page they come from.
 */
export type TopicId = "kubernetes" | "ci-cd" | "devsecops" | "observability" | "architecture" | "run" | "backup" | "inventory";

export interface Topic {
  id: TopicId;
  /** The name of the book on the shelf. */
  label: string;
  /** The page of this site the book's answers come from. */
  href: string;
  /** What the link to that page says, at the foot of the book's list. */
  page: string;
}

/** A heading on the shelf and the books under it, in the order they are shown. */
export interface Group {
  id: string;
  label: string;
  /** One line under the heading. */
  line: string;
  topics: TopicId[];
}

export interface Question {
  id: string;
  topic: TopicId;
  question: string;
  /** One paragraph each. */
  answer: string[];
  /** What the page says is limited or unfinished about this part, when it says so. */
  limit?: string;
  /** The public files that back the answer. */
  sources: Evidence[];
  /** The page of this site that shows it in practice. */
  follow?: Evidence;
}

/** A question's address in the page: lower-case words joined by hyphens. */
export function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** The value, or a clear failure when the content it was looked up in has changed: a question must never lose its answer silently. */
export function need<T>(found: T | undefined, what: string): T {
  if (found === undefined) throw new Error(`No ${what}`);
  return found;
}

/** The text with a full stop at its end, unless it already ends a sentence. */
export function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

/** Each link once, in the order first met. */
export function unique(links: readonly Evidence[]): Evidence[] {
  const seen = new Set<string>();
  return links.filter((link) => !seen.has(link.href) && seen.add(link.href));
}
