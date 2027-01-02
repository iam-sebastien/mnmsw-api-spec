import { loadNotes, saveNotes, STORAGE_KEY, type NoteEntry, type SaveResult } from "@/content/notebook";
import { loadProgress, PROGRESS_KEY, saveProgress } from "@/study/progress";
import { cleanDeleted, trimDeleted, type AccountData } from "./data";

export const DELETED_KEY = "bashdojo:notebook.deleted.v1";
export const SYNC_KEY = "bashdojo:account.sync.v1";

type Reads = Pick<Storage, "getItem">;
type Writes = Pick<Storage, "setItem">;

export function loadDeleted(storage: Reads | null): Record<string, number> {
  if (!storage) return {};
  try {
    return cleanDeleted(JSON.parse(storage.getItem(DELETED_KEY) ?? "{}"));
  } catch {
    return {};
  }
}

export function saveDeleted(storage: Writes | null, deleted: Record<string, number>): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DELETED_KEY, JSON.stringify(trimDeleted(deleted)));
    return true;
  } catch {
    return false;
  }
}

/** Remembers which notes went from one list to the next, and when, so that an account does not bring them back. */
export function recordDeletions(storage: (Reads & Writes) | null, before: NoteEntry[], after: NoteEntry[], now: number = Date.now()): void {
  const kept = new Set(after.map((note) => note.id));
  const gone = before.filter((note) => !kept.has(note.id));
  if (gone.length === 0) return;
  const deleted = loadDeleted(storage);
  for (const note of gone) deleted[note.id] = now;
  saveDeleted(storage, deleted);
}

/** Which account this browser's notes were last saved to, the version of it that was read, and whether saving is switched off. */
export interface SyncMeta {
  subject: string;
  version: number;
  paused?: boolean;
}

export function loadMeta(storage: Reads | null): SyncMeta | null {
  if (!storage) return null;
  try {
    const value: unknown = JSON.parse(storage.getItem(SYNC_KEY) ?? "null");
    if (typeof value !== "object" || value === null) return null;
    const read = value as Record<string, unknown>;
    if (typeof read.subject !== "string" || !read.subject || typeof read.version !== "number" || !Number.isInteger(read.version) || read.version < 0) return null;
    return { subject: read.subject.slice(0, 100), version: read.version, ...(read.paused === true ? { paused: true } : {}) };
  } catch {
    return null;
  }
}

export function saveMeta(storage: Writes | null, meta: SyncMeta): void {
  try {
    storage?.setItem(SYNC_KEY, JSON.stringify(meta));
  } catch {
    // Not kept: the next visit reads the account again and merges, which costs a request and nothing more.
  }
}

export function readLocal(storage: Reads | null): AccountData {
  return { notes: loadNotes(storage), deleted: loadDeleted(storage), progress: loadProgress(storage) };
}

/** What could not be kept here, or "saved". */
export function writeLocal(storage: (Reads & Writes) | null, data: AccountData): SaveResult {
  const notes = saveNotes(storage, data.notes);
  if (notes !== "saved") return notes;
  if (!saveProgress(storage, data.progress) || !saveDeleted(storage, data.deleted)) return "refused";
  return "saved";
}

/** What this browser holds of one account's data, gone: for when another account signs in on the same browser. */
export function clearLocal(storage: Pick<Storage, "removeItem"> | null): void {
  for (const key of [STORAGE_KEY, PROGRESS_KEY, DELETED_KEY, SYNC_KEY]) {
    try {
      storage?.removeItem(key);
    } catch {
      // Switched off: there is nothing kept to remove.
    }
  }
}
