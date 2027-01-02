import { cleanNote, type NoteEntry } from "@/content/notebook";
import { loadProgress, type Progress } from "@/study/progress";

/** What a signed-in visitor's account keeps: the notes, which notes were deleted and when, and the ticks on the learning paths. */
export interface AccountData {
  notes: NoteEntry[];
  /** When each deleted note was deleted (milliseconds), so a note removed on one device is not brought back by another. */
  deleted: Record<string, number>;
  progress: Progress;
}

/** The most deletions remembered; the oldest go first. */
export const MAX_DELETIONS = 2000;

export const emptyData = (): AccountData => ({ notes: [], deleted: {}, progress: {} });

export const isEmpty = (data: AccountData) => data.notes.length === 0 && Object.keys(data.deleted).length === 0 && Object.keys(data.progress).length === 0;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export function cleanDeleted(raw: unknown): Record<string, number> {
  const kept: Record<string, number> = {};
  if (!isRecord(raw)) return kept;
  for (const [id, at] of Object.entries(raw)) if (id && id.length <= 100 && typeof at === "number" && Number.isFinite(at)) kept[id] = at;
  return trimDeleted(kept);
}

export function trimDeleted(deleted: Record<string, number>): Record<string, number> {
  const entries = Object.entries(deleted);
  if (entries.length <= MAX_DELETIONS) return deleted;
  return Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, MAX_DELETIONS));
}

/** What the account service sent, as data: each part is checked and cut to its shape before it is used, as a backup file is. */
export function cleanData(raw: unknown): AccountData | null {
  if (!isRecord(raw)) return null;
  const notes = Array.isArray(raw.notes) ? raw.notes.map(cleanNote).filter((note): note is NoteEntry => note !== null) : [];
  return {
    notes,
    deleted: cleanDeleted(raw.deleted),
    progress: loadProgress({ getItem: () => JSON.stringify(raw.progress ?? {}) }),
  };
}

/**
 * Two copies of the same account's data made into one, the same way wherever it is done: a note is kept as its newest edit; a note
 * deleted after its last edit stays deleted, and one edited after it was deleted comes back; a learning path keeps the side that was
 * ticked last. Nothing is lost that was changed after the other side last changed it.
 */
export function mergeAccount(local: AccountData, remote: AccountData | null): AccountData {
  const deleted: Record<string, number> = {};
  for (const source of [remote?.deleted ?? {}, local.deleted]) for (const [id, at] of Object.entries(source)) deleted[id] = Math.max(deleted[id] ?? 0, at);

  const byId = new Map<string, NoteEntry>();
  for (const note of [...(remote?.notes ?? []), ...local.notes]) {
    const have = byId.get(note.id);
    if (!have || note.updated >= have.updated) byId.set(note.id, note);
  }
  const notes: NoteEntry[] = [];
  for (const note of byId.values()) {
    if ((deleted[note.id] ?? -1) >= note.updated) continue;
    delete deleted[note.id];
    notes.push(note);
  }
  notes.sort((a, b) => b.updated - a.updated);

  const progress: Progress = { ...(remote?.progress ?? {}) };
  for (const [id, mine] of Object.entries(local.progress)) {
    const theirs = progress[id];
    if (!theirs || (mine.updated ?? 0) >= (theirs.updated ?? 0)) progress[id] = mine;
  }
  return { notes, deleted: trimDeleted(deleted), progress };
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (isRecord(value)) return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
  return value;
}

/** Whether two copies say the same thing, whatever order their notes and keys came in. */
export function sameData(a: AccountData, b: AccountData): boolean {
  const canonical = (data: AccountData) => JSON.stringify(sorted({ ...data, notes: [...data.notes].sort((x, y) => (x.id < y.id ? -1 : 1)) }));
  return canonical(a) === canonical(b);
}
