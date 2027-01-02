import { useSyncExternalStore } from "react";
import { getStorage } from "@/lib/storage";
import { forgetSession, hasSignedInBefore, resumeSession, type Session } from "@/library/session";
import { deleteAccount, AccountError } from "./api";
import { accountsEnabled } from "./enabled";
import { loadMeta, saveMeta } from "./local";
import { syncAccount } from "./sync";

export type SyncStatus =
  | { phase: "off" }
  | { phase: "syncing" }
  | { phase: "synced"; at: number }
  | { phase: "paused" }
  | { phase: "failed"; message: string };

/** Sent on the window when the account's copy changed what this browser holds, so the page reads it again. */
export const SYNCED_EVENT = "bashdojo:synced";
export const DELAY_MS = 1500;

const listeners = new Set<() => void>();
let status: SyncStatus = { phase: "off" };
let session: Session | null = null;
let starting: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let again = false;

function set(next: SyncStatus) {
  status = next;
  for (const listener of listeners) listener();
}

export const getStatus = () => status;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, getStatus, getStatus);
}

/** The signed-in session this page is saving with, or null (for the parts of a page that offer account actions). */
export const activeSession = () => session;

async function run(): Promise<void> {
  if (!session) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  set({ phase: "syncing" });
  try {
    const result = await syncAccount(session, getStorage());
    if (!result.ok) {
      if (result.reason === "signed-out") {
        session = null;
        forgetSession();
        set({ phase: "off" });
      } else {
        set({ phase: "failed", message: result.message });
      }
    } else {
      set(result.paused ? { phase: "paused" } : { phase: "synced", at: result.at });
      if (result.changed) window.dispatchEvent(new Event(SYNCED_EVENT));
    }
  } finally {
    running = false;
  }
  if (again) {
    again = false;
    await run();
  }
}

/**
 * Starts saving to the account, once for each page: only where the site offers accounts and this browser has signed in before (so a
 * visitor who never signed in causes no request and no redirect), then picks the sign-in up and syncs. Safe to call from every part of a page.
 */
export function startAccountSync(): Promise<void> {
  starting ??= (async () => {
    if (!hasSignedInBefore() || !(await accountsEnabled())) return;
    session = await resumeSession();
    await run();
  })();
  return starting;
}

/** Something in the notes or ticks changed here: save to the account shortly, when the changes have stopped. */
export function requestSync(): void {
  if (!session) return;
  clearTimeout(timer);
  timer = setTimeout(() => void run(), DELAY_MS);
}

/** Deletes the account's saved copy for good and stops saving from this browser until it is switched on again. What is in this browser stays. */
export async function deleteSavedCopy(): Promise<string | null> {
  const token = await session?.token();
  if (!session || !token) return "You are not signed in.";
  clearTimeout(timer);
  try {
    await deleteAccount(token);
  } catch (error) {
    return error instanceof AccountError && error.status !== 0 ? "The saved copy could not be deleted." : "Your account could not be reached, so nothing was deleted.";
  }
  saveMeta(getStorage(), { subject: session.subject, version: 0, paused: true });
  set({ phase: "paused" });
  return null;
}

/** Switches saving to the account back on, and saves now. */
export async function resumeSaving(): Promise<void> {
  const storage = getStorage();
  const meta = loadMeta(storage);
  if (!session) return;
  saveMeta(storage, { subject: session.subject, version: meta?.version ?? 0 });
  await run();
}

/** Forgets everything the page held, for tests. */
export function resetRunner() {
  clearTimeout(timer);
  status = { phase: "off" };
  session = null;
  starting = null;
  running = false;
  again = false;
  listeners.clear();
}
