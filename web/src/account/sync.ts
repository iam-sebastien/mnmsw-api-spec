import type { Session } from "@/library/session";
import { AccountError, getAccount, putAccount, type Remote } from "./api";
import { isEmpty, mergeAccount, sameData } from "./data";
import { clearLocal, loadMeta, readLocal, saveMeta, writeLocal } from "./local";

export type SyncResult =
  | { ok: true; at: number; /** Whether this browser's own copy changed (something came from the account, or another account's copy was dropped). */ changed: boolean; paused: boolean }
  | { ok: false; reason: "signed-out" | "failed"; message: string };

const TRIES = 3;

function failure(error: unknown): SyncResult {
  if (!(error instanceof AccountError)) return { ok: false, reason: "failed", message: "Saving to your account did not work. Your notes are safe in this browser." };
  if (error.status === 401) return { ok: false, reason: "signed-out", message: "Your sign-in has ended, so nothing is saved to your account." };
  const message = error.status === 413
    ? "Your notes are too big to save to your account. Export a backup and delete some notes."
    : error.status === 429
      ? "Too many tries just now; it will try again the next time something changes."
      : error.status === 0 || error.status >= 500
        ? "Your account could not be reached, so nothing was saved there. Your notes are safe in this browser."
        : "Saving to your account did not work. Your notes are safe in this browser.";
  return { ok: false, reason: "failed", message };
}

/**
 * Brings this browser's notes and ticks and the signed-in account's copy to the same thing: reads the account, merges (data.ts), keeps
 * the result here, and saves it back if the account's copy differs. The save names the version it read, so a change made on another
 * device in between is met by reading again (up to three times), never overwritten. Nothing is sent for an account with nothing to keep.
 *
 * If this browser's notes were last saved to another account they are not merged into this one, they are dropped from the browser (they
 * are in that account): a shared computer must not carry one person's notes into another's account.
 */
export async function syncAccount(session: Session, storage: Storage | null, now: () => number = Date.now): Promise<SyncResult> {
  if (!storage) return { ok: false, reason: "failed", message: "This browser keeps nothing for the site, so notes cannot be saved to an account." };
  let changed = false;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    const token = await session.token();
    if (!token) return { ok: false, reason: "signed-out", message: "Your sign-in has ended, so nothing is saved to your account." };

    let meta = loadMeta(storage);
    if (meta && meta.subject !== session.subject) {
      clearLocal(storage);
      meta = null;
      changed = true;
    }
    if (meta?.paused) return { ok: true, at: now(), changed, paused: true };

    let remote: Remote;
    try {
      remote = await getAccount(token);
    } catch (error) {
      return failure(error);
    }
    const local = readLocal(storage);
    const merged = mergeAccount(local, remote.data);
    if (!sameData(local, merged)) {
      if (writeLocal(storage, merged) !== "saved") return { ok: false, reason: "failed", message: "This browser could not keep the notes from your account, so nothing was changed." };
      changed = true;
    }
    if ((remote.data === null && isEmpty(merged)) || (remote.data !== null && sameData(remote.data, merged))) {
      saveMeta(storage, { subject: session.subject, version: remote.version });
      return { ok: true, at: now(), changed, paused: false };
    }
    try {
      saveMeta(storage, { subject: session.subject, version: await putAccount(token, remote.version, merged) });
      return { ok: true, at: now(), changed, paused: false };
    } catch (error) {
      if (!(error instanceof AccountError && error.status === 412 && attempt < TRIES)) return failure(error);
    }
  }
  return { ok: false, reason: "failed", message: "Saving to your account did not work. Your notes are safe in this browser." };
}
