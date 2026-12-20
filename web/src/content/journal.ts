/** Engineering Journal entries: one Markdown file per entry in ./journal, with a small front-matter block. */

export interface JournalEntry {
  slug: string;
  title: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  summary: string;
  tags: string[];
  /** Markdown body, without the front matter. */
  body: string;
}

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses `key: value` front matter. Required: title, date, summary. Optional: tags (comma-separated). */
export function parseJournalEntry(slug: string, source: string): JournalEntry {
  const match = FRONT_MATTER.exec(source.replace(/\r\n/g, "\n"));
  if (!match) throw new Error(`journal entry "${slug}" has no front matter`);

  const fields: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const colon = line.indexOf(":");
    if (colon > 0) fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  for (const key of ["title", "date", "summary"]) {
    if (!fields[key]) throw new Error(`journal entry "${slug}" is missing "${key}"`);
  }
  if (!ISO_DATE.test(fields.date)) throw new Error(`journal entry "${slug}" has a date that is not YYYY-MM-DD`);

  return {
    slug,
    title: fields.title,
    date: fields.date,
    summary: fields.summary,
    tags: fields.tags ? fields.tags.split(",").map((tag) => tag.trim()).filter(Boolean) : [],
    body: match[2].trim(),
  };
}

/** "./journal/2026-12-16-the-scan-that-never-ran.md" -> "the-scan-that-never-ran" */
export function slugFromPath(path: string): string {
  const file = path.split("/").pop() ?? path;
  return file.replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
}

/** Newest first; entries on the same day by title. */
export function sortEntries(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

const sources = import.meta.glob("./journal/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

export const JOURNAL_ENTRIES: JournalEntry[] = sortEntries(
  Object.entries(sources).map(([path, source]) => parseJournalEntry(slugFromPath(path), source)),
);

/** "2026-12-16" as "December 16, 2026", the same in every time zone. */
export function formatEntryDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
