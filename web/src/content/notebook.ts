/**
 * The notebook (/notes): notes the visitor writes themselves, with a category and tags, kept in this browser's storage and
 * nowhere else unless the visitor has signed in to an account, which saves a copy there too (account/). A note is only ever drawn as text, never as markup, and anything that comes back
 * from storage or from a backup file is treated as data: each field is checked and cut to its limit before it is used.
 */
export const NOTEBOOK_PATH = "/books/notebook";

export const CATEGORIES = ["Learning", "Troubleshooting", "Production", "Reference"] as const;
export type Category = (typeof CATEGORIES)[number];

/** The colour a category wears on the page (see styles/notebook.css). */
export const CATEGORY_TONE: Record<Category, "ok" | "warn" | "bad" | "info"> = {
  Learning: "ok",
  Troubleshooting: "warn",
  Production: "bad",
  Reference: "info",
};

export interface NoteEntry {
  id: string;
  title: string;
  category: Category;
  tags: string[];
  body: string;
  /** Milliseconds since 1970 of the last save; the newest note is listed first. */
  updated: number;
}

/** A starting point for a new note: the headings to fill in. */
export interface Template {
  name: string;
  category: Category;
  tags: string[];
  title: string;
  body: string;
}

export const TEMPLATES: Template[] = [
  { name: "Learning note", category: "Learning", tags: ["kubernetes"], title: "", body: "What I learned\n- \n\nWhy it matters\n- \n\nTry it\n- " },
  { name: "Incident write-up", category: "Production", tags: ["incident"], title: "Incident: ", body: "What happened\n- \n\nTimeline\n- \n\nRoot cause\n- \n\nWhat we changed\n- " },
  { name: "Debugging log", category: "Troubleshooting", tags: ["debugging"], title: "Problem: ", body: "Symptom\n- \n\nWhat I checked\n- \n\nFix\n- " },
  { name: "Command cheat sheet", category: "Reference", tags: ["cli"], title: "Cheat sheet: ", body: "$ \n$ \n$ " },
];

export const STORAGE_KEY = "bashdojo:notebook.v1";

/** The largest backup file read, in bytes, and the most kept, in characters of JSON (well under the 5 MB most browsers give a site). */
export const MAX_BACKUP_BYTES = 2_000_000;
export const MAX_STORED_CHARS = 2_000_000;

export const LIMITS = { id: 60, title: 200, tag: 40, tags: 20, body: 200_000 } as const;

const isCategory = (value: unknown): value is Category => typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Tags as people type them ("Kubernetes, networking"): lower case, no blanks, no repeats, cut to the limits. */
export function cleanTags(tags: unknown[]): string[] {
  const seen = new Set<string>();
  for (const tag of tags) {
    if (typeof tag !== "string") continue;
    const clean = tag.trim().toLowerCase().slice(0, LIMITS.tag);
    if (clean) seen.add(clean);
    if (seen.size >= LIMITS.tags) break;
  }
  return [...seen];
}

/** One note from untrusted data, or null where it is not a note (no text for a title or a body). */
export function cleanNote(raw: unknown): NoteEntry | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.title !== "string" || typeof raw.body !== "string" || !raw.id) return null;
  return {
    id: raw.id.slice(0, LIMITS.id),
    title: raw.title.slice(0, LIMITS.title),
    category: isCategory(raw.category) ? raw.category : "Learning",
    tags: Array.isArray(raw.tags) ? cleanTags(raw.tags) : [],
    body: raw.body.slice(0, LIMITS.body),
    updated: typeof raw.updated === "number" && Number.isFinite(raw.updated) ? raw.updated : Date.now(),
  };
}

function cleanList(data: unknown): NoteEntry[] {
  return Array.isArray(data) ? data.map(cleanNote).filter((note): note is NoteEntry => note !== null) : [];
}

/** What was kept earlier; anything unreadable is the same as nothing. */
export function loadNotes(storage: Pick<Storage, "getItem"> | null): NoteEntry[] {
  if (!storage) return [];
  try {
    return cleanList(JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

/** "too-big" keeps nothing and changes nothing; "refused" is a browser that would not store it (full or switched off). */
export type SaveResult = "saved" | "too-big" | "refused";

export function saveNotes(storage: Pick<Storage, "setItem"> | null, notes: NoteEntry[]): SaveResult {
  if (!storage) return "refused";
  const json = JSON.stringify(notes);
  if (json.length > MAX_STORED_CHARS) return "too-big";
  try {
    storage.setItem(STORAGE_KEY, json);
    return "saved";
  } catch {
    return "refused";
  }
}

/** The text of the backup file: the same notes, with a name and a version so a later site can tell what it is reading. */
export function backupText(notes: NoteEntry[]): string {
  return JSON.stringify({ app: "bashdojo-notes", version: 1, notes }, null, 2);
}

/** The notes in a backup file (a list, or an object with a "notes" list), or null where it is not one. Notes without text are left out. */
export function parseBackup(text: string): NoteEntry[] | null {
  try {
    const data: unknown = JSON.parse(text);
    const list = Array.isArray(data) ? data : isRecord(data) ? data.notes : undefined;
    return Array.isArray(list) ? cleanList(list) : null;
  } catch {
    return null;
  }
}

/** Adds the notes of a backup to the ones kept; a note that is already here (same id) is left as it is. */
export function mergeBackup(kept: NoteEntry[], incoming: NoteEntry[]): { notes: NoteEntry[]; added: number; already: number } {
  const have = new Set(kept.map((note) => note.id));
  const fresh = incoming.filter((note, at) => !have.has(note.id) && incoming.findIndex((other) => other.id === note.id) === at);
  return { notes: [...fresh, ...kept], added: fresh.length, already: incoming.length - fresh.length };
}

export const ALL_CATEGORIES = "All categories";
export const ALL_TAGS = "All tags";

export interface Filter {
  query: string;
  category: string;
  tag: string;
}

/** The notes that match a search and the two filters, the most recently saved first. */
export function visibleNotes(notes: NoteEntry[], { query, category, tag }: Filter): NoteEntry[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return notes
    .filter((note) => (category === ALL_CATEGORIES || note.category === category) && (tag === ALL_TAGS || note.tags.includes(tag)))
    .filter((note) => {
      const text = `${note.title} ${note.body} ${note.tags.join(" ")}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => b.updated - a.updated);
}

export const tagsOf = (notes: NoteEntry[]) => [...new Set(notes.flatMap((note) => note.tags))].sort();

/** The first lines of a note on its card, as one run of text. */
export const snippet = (body: string) => body.replace(/\s+/g, " ").trim().slice(0, 160) || "Empty note";

export const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
