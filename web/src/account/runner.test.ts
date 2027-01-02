import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/library/session";
import { AccountError } from "./api";
import { loadMeta, SYNC_KEY } from "./local";

const mocks = vi.hoisted(() => ({
  syncAccount: vi.fn(), deleteAccount: vi.fn(), accountsEnabled: vi.fn(), resumeSession: vi.fn(), hasSignedInBefore: vi.fn(), forgetSession: vi.fn(),
}));
vi.mock("./sync", () => ({ syncAccount: mocks.syncAccount }));
vi.mock("./api", async (original) => ({ ...(await original<typeof import("./api")>()), deleteAccount: mocks.deleteAccount }));
vi.mock("./enabled", () => ({ accountsEnabled: mocks.accountsEnabled }));
vi.mock("@/library/session", () => ({ resumeSession: mocks.resumeSession, hasSignedInBefore: mocks.hasSignedInBefore, forgetSession: mocks.forgetSession }));

import { activeSession, DELAY_MS, deleteSavedCopy, getStatus, requestSync, resetRunner, resumeSaving, startAccountSync, SYNCED_EVENT } from "./runner";

const session: Session = { subject: "user-1", name: "ada", token: async () => "tok" };
const ok = (over = {}) => ({ ok: true, at: 99, changed: false, paused: false, ...over });

beforeEach(() => {
  resetRunner();
  window.localStorage.clear();
  mocks.syncAccount.mockReset().mockResolvedValue(ok());
  mocks.deleteAccount.mockReset().mockResolvedValue(undefined);
  mocks.accountsEnabled.mockReset().mockResolvedValue(true);
  mocks.resumeSession.mockReset().mockResolvedValue(session);
  mocks.hasSignedInBefore.mockReset().mockReturnValue(true);
  mocks.forgetSession.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("starting to save to the account on a page", () => {
  it("asks nothing and redirects nowhere for a visitor who has not signed in", async () => {
    mocks.hasSignedInBefore.mockReturnValue(false);
    await startAccountSync();
    expect(mocks.accountsEnabled).not.toHaveBeenCalled();
    expect(mocks.resumeSession).not.toHaveBeenCalled();
    expect(mocks.syncAccount).not.toHaveBeenCalled();
    expect(getStatus()).toEqual({ phase: "off" });
  });

  it("does nothing on a site that has not switched accounts on", async () => {
    mocks.accountsEnabled.mockResolvedValue(false);
    await startAccountSync();
    expect(mocks.resumeSession).not.toHaveBeenCalled();
    expect(getStatus()).toEqual({ phase: "off" });
  });

  it("picks the sign-in up and saves once, however many parts of the page ask", async () => {
    await Promise.all([startAccountSync(), startAccountSync(), startAccountSync()]);
    expect(mocks.resumeSession).toHaveBeenCalledTimes(1);
    expect(mocks.syncAccount).toHaveBeenCalledTimes(1);
    expect(getStatus()).toEqual({ phase: "synced", at: 99 });
    expect(activeSession()).toBe(session);
  });

  it("stays off where the provider has no sign-in after all", async () => {
    mocks.resumeSession.mockResolvedValue(null);
    await startAccountSync();
    expect(mocks.syncAccount).not.toHaveBeenCalled();
    expect(getStatus()).toEqual({ phase: "off" });
  });

  it("tells the page to read its notes again only when the account changed what this browser holds", async () => {
    const heard = vi.fn();
    window.addEventListener(SYNCED_EVENT, heard);
    await startAccountSync();
    expect(heard).not.toHaveBeenCalled();
    mocks.syncAccount.mockResolvedValue(ok({ changed: true }));
    vi.useFakeTimers();
    requestSync();
    await vi.advanceTimersByTimeAsync(DELAY_MS + 1);
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(SYNCED_EVENT, heard);
  });

  it("shows a failure in plain words and keeps the session for the next try", async () => {
    mocks.syncAccount.mockResolvedValue({ ok: false, reason: "failed", message: "Your account could not be reached." });
    await startAccountSync();
    expect(getStatus()).toEqual({ phase: "failed", message: "Your account could not be reached." });
    expect(activeSession()).toBe(session);
  });

  it("forgets a sign-in that has ended and shows the page as a visitor's", async () => {
    mocks.syncAccount.mockResolvedValue({ ok: false, reason: "signed-out", message: "ended" });
    await startAccountSync();
    expect(mocks.forgetSession).toHaveBeenCalledTimes(1);
    expect(getStatus()).toEqual({ phase: "off" });
    expect(activeSession()).toBeNull();
  });

  it("shows saving as switched off when it is", async () => {
    mocks.syncAccount.mockResolvedValue(ok({ paused: true }));
    await startAccountSync();
    expect(getStatus()).toEqual({ phase: "paused" });
  });
});

describe("saving after a change", () => {
  it("waits until the changes have stopped, then saves once", async () => {
    await startAccountSync();
    mocks.syncAccount.mockClear();
    vi.useFakeTimers();
    requestSync();
    vi.advanceTimersByTime(DELAY_MS - 1);
    requestSync();
    vi.advanceTimersByTime(DELAY_MS - 1);
    expect(mocks.syncAccount).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(mocks.syncAccount).toHaveBeenCalledTimes(1);
  });

  it("does nothing for a visitor with no account", () => {
    vi.useFakeTimers();
    requestSync();
    vi.advanceTimersByTime(DELAY_MS * 2);
    expect(mocks.syncAccount).not.toHaveBeenCalled();
  });

  it("saves again afterwards when a change comes while it is saving", async () => {
    let release!: () => void;
    mocks.syncAccount.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(ok()); }));
    const started = startAccountSync();
    await vi.waitFor(() => expect(mocks.syncAccount).toHaveBeenCalledTimes(1));
    expect(getStatus()).toEqual({ phase: "syncing" });
    vi.useFakeTimers();
    requestSync();
    await vi.advanceTimersByTimeAsync(DELAY_MS + 1);
    expect(mocks.syncAccount).toHaveBeenCalledTimes(1);
    release();
    await started;
    expect(mocks.syncAccount).toHaveBeenCalledTimes(2);
  });
});

describe("the account actions", () => {
  it("deletes the saved copy and stops saving from this browser, keeping what is here", async () => {
    await startAccountSync();
    expect(await deleteSavedCopy()).toBeNull();
    expect(mocks.deleteAccount).toHaveBeenCalledWith("tok");
    expect(getStatus()).toEqual({ phase: "paused" });
    expect(loadMeta(window.localStorage)).toEqual({ subject: "user-1", version: 0, paused: true });
  });

  it("cancels a save that was waiting when the copy is deleted", async () => {
    await startAccountSync();
    mocks.syncAccount.mockClear();
    vi.useFakeTimers();
    requestSync();
    await deleteSavedCopy();
    await vi.advanceTimersByTimeAsync(DELAY_MS * 2);
    expect(mocks.syncAccount).not.toHaveBeenCalled();
  });

  it("says what went wrong and changes nothing when the delete does not go through", async () => {
    await startAccountSync();
    mocks.deleteAccount.mockRejectedValueOnce(new AccountError(0, "offline"));
    expect(await deleteSavedCopy()).toMatch(/could not be reached/);
    mocks.deleteAccount.mockRejectedValueOnce(new AccountError(500, "boom"));
    expect(await deleteSavedCopy()).toMatch(/could not be deleted/);
    expect(getStatus()).toEqual({ phase: "synced", at: 99 });
    expect(window.localStorage.getItem(SYNC_KEY)).toBeNull();
  });

  it("has nothing to delete without a sign-in", async () => {
    expect(await deleteSavedCopy()).toBe("You are not signed in.");
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });

  it("switches saving back on and saves now", async () => {
    await startAccountSync();
    await deleteSavedCopy();
    mocks.syncAccount.mockClear().mockResolvedValue(ok({ at: 150 }));
    await resumeSaving();
    expect(loadMeta(window.localStorage)).toEqual({ subject: "user-1", version: 0 });
    expect(mocks.syncAccount).toHaveBeenCalledTimes(1);
    expect(getStatus()).toEqual({ phase: "synced", at: 150 });
  });
});
