/**
 * The answers to the study questions. Each book has one file (data/answers/<slug>.json) with one entry per question, in the same
 * order as the book's rows (data/books/<slug>.json), so the answer to a row is answers[row.n - 1]. They are separate from the rows
 * because they are most of the weight: the list of a book is its titles and companies, and an answer is only fetched when a
 * question is opened or the book is read.
 *
 * The text is HTML in our own bundled files (paragraphs, lists, code, a table), never anything a visitor typed, and
 * answers.test.ts holds it to that: a short list of tags, no attributes but a code block's language, no links.
 */
export interface Answer {
  /** The answer: a one-line takeaway as the first paragraph, then the explanation. */
  html: string;
  /** The question's diagram as Mermaid text, for the questions that have one. */
  mmd?: string;
}

const loaders = import.meta.glob<Answer[]>("./data/answers/*.json", { import: "default" });
const loading = new Map<string, Promise<Answer[]>>();

/** The answers of one book, fetched once however many pages ask for them. */
export function loadAnswers(slug: string): Promise<Answer[]> {
  const load = loaders[`./data/answers/${slug}.json`];
  if (!load) return Promise.reject(new Error(`There are no answers for ${slug}.`));
  let pending = loading.get(slug);
  if (!pending) {
    pending = load();
    loading.set(slug, pending);
    pending.catch(() => loading.delete(slug));
  }
  return pending;
}

/** The tags a written answer uses. Held to the bundled data by answers.test.ts, which also holds the data to exactly this list. */
export const ANSWER_TAGS: ReadonlySet<string> = new Set(["p", "code", "pre", "ul", "ol", "li", "strong", "em", "table", "thead", "tbody", "tr", "th", "td"]);
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)(?:>|$)/g;
const CODE_LANGUAGE = /^\s+class="language-[a-z0-9]+"\s*$/;

/**
 * An answer's HTML as it may be put into the page (the one place it is: AnswerBody and the reader's PageSheet both take it from splitAnswer).
 * The answers are our own bundled files, so every tag in them is already one of ANSWER_TAGS and the text comes back as it was (a code block
 * and a `pre` gain translate="no", so a browser's page translation leaves commands alone); this is the second lock behind the test on the data. A tag that is not on the list, or that carries an attribute (other than a code block's language),
 * is turned into the text of itself, so a script, an `onerror=` or a `javascript:` link is shown as words and never runs.
 */
export function safeAnswerHtml(html: string): string {
  return html.replace(TAG, (tag, slash: string, name: string, attributes: string) => {
    const plain = attributes.trim() === "" && tag.endsWith(">");
    const language = slash === "" && name.toLowerCase() === "code" && CODE_LANGUAGE.test(attributes) && tag.endsWith(">");
    if (ANSWER_TAGS.has(name) && (plain || language)) {
      // Commands and code are not put through a browser's page translation; the words around them are.
      return slash === "" && (name === "code" || name === "pre") ? `<${name} translate="no"${attributes}>` : tag;
    }
    return tag.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  });
}

/** The first paragraph is the answer's takeaway; the drawing goes under it and the rest of the explanation under that. */
export function splitAnswer(html: string): { lead: string; rest: string } {
  const safe = safeAnswerHtml(html);
  const match = /^\s*<p>[\s\S]*?<\/p>/.exec(safe);
  if (!match) return { lead: "", rest: safe };
  return { lead: match[0], rest: safe.slice(match[0].length) };
}
