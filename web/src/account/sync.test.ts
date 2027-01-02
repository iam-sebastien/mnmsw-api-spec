import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NoteEntry } from "@/content/notebook";
import type { Session } from "@/library/session";
import { AccountError } from "./api";
import { emptyData, type AccountData } from "./data";
import { DELETED_KEY, loadMeta, readLocal, SYNC_KEY, writeLocal } from "./local";
import { syncAccount } from "./sync";

const service = vi.hoisted(() => ({ getAccount: vi.fn(), putAccount: vi.fn() }));
vi.mock("./api", async (original) => ({ ...(await original<typeof import("./api")>()), ...service }));

const note = (id: string, updated: number, body = ""): NoteEntry => ({ id, title: `Note ${id}`, category: "Learning", tags: [], body, updated });
const data = (parts: Partial<AccountData> = {}): AccountData => ({ ...emptyData(), ...parts });
const session = (over: Partial<Session> = {}): Session => ({ subject: "user-1", name: "ada", token: async () => "tok", ...over });
const storage = () => window.localStorage;
const sent = () => service.putAccount.mock.calls.map((call) => call[2] as AccountData);

beforeEach(() => {
  window.localStorage.clear();
  service.getAccount.mockReset().mockResolvedValue({ version: 0, data: null });
  service.putAccount.mockReset().mockImplementation(async (_t: string, version: number) => version + 1);
});

describe("saving this browser's notes to the account", () => {
  it("adopts what this browser already holds the first time, naming the version it read", async () => {
    writeLocal(storage(), data({ notes: [note("a", 5), note("b", 9)], progress: { git: { updated: 2 } } }));
    const result = await syncAccount(session(), storage(), () => 123);
    expect(result).toEqual({ ok: true, at: 123, changed: false, paused: false });
    expect(service.putAccount).toHaveBeenCalledTimes(1);
    expect(service.putAccount.mock.calls[0]!.slice(0, 2)).toEqual(["tok", 0]);
    expect(sent()[0]!.notes.map((n) => n.id)).toEqual(["b", "a"]);
    expect(loadMeta(storage())).toEqual({ subject: "user-1", version: 1 });
  });

  it("sends nothing for an account with nothing to keep, anywhere", async () => {
    const result = await syncAccount(session(), storage());
    expect(result).toMatchObject({ ok: true, changed: false });
    expect(service.putAccount).not.toHaveBeenCalled();
    expect(loadMeta(storage())).toEqual({ subject: "user-1", version: 0 });
  });

  it("takes what the account has onto this browser without saving it back", async () => {
    service.getAccount.mockResolvedValue({ version: 4, data: data({ notes: [note("r", 7, "from the laptop")], deleted: { z: 3 } }) });
    const result = await syncAccount(session(), storage());
    expect(result).toMatchObject({ ok: true, changed: true });
    expect(service.putAccount).not.toHaveBeenCalled();
    expect(readLocal(storage()).notes).toEqual([note("r", 7, "from the laptop")]);
    expect(loadMeta(storage())).toEqual({ subject: "user-1", version: 4 });
  });

  it("merges when both sides have something, keeps it here and saves it to the account", async () => {
    writeLocal(storage(), data({ notes: [note("mine", 5)] }));
    service.getAccount.mockResolvedValue({ version: 2, data: data({ notes: [note("theirs", 6)] }) });
    const result = await syncAccount(session(), storage());
    expect(result).toMatchObject({ ok: true, changed: true });
    expect(readLocal(storage()).notes.map((n) => n.id)).toEqual(["theirs", "mine"]);
    expect(sent()[0]!.notes.map((n) => n.id)).toEqual(["theirs", "mine"]);
    expect(service.putAccount.mock.calls[0]![1]).toBe(2);
    expect(loadMeta(storage())!.version).toBe(3);
  });

  it("does nothing more when the two already agree", async () => {
    const same = data({ notes: [note("a", 5)] });
    writeLocal(storage(), same);
    service.getAccount.mockResolvedValue({ version: 6, data: same });
    expect(await syncAccount(session(), storage())).toMatchObject({ ok: true, changed: false });
    expect(service.putAccount).not.toHaveBeenCalled();
    expect(loadMeta(storage())!.version).toBe(6);
  });

  it("a note deleted here is deleted in the account too, and stays deleted", async () => {
    service.getAccount.mockResolvedValue({ version: 1, data: data({ notes: [note("gone", 5), note("kept", 6)] }) });
    writeLocal(storage(), data({ notes: [note("kept", 6)], deleted: { gone: 8 } }));
    await syncAccount(session(), storage());
    expect(sent()[0]!.notes.map((n) => n.id)).toEqual(["kept"]);
    expect(sent()[0]!.deleted).toEqual({ gone: 8 });
    expect(JSON.parse(storage().getItem(DELETED_KEY)!)).toEqual({ gone: 8 });
  });

  it("reads again and saves again when another device saved in between, and gives up after three tries", async () => {
    writeLocal(storage(), data({ notes: [note("a", 5)] }));
    service.getAccount.mockResolvedValueOnce({ version: 0, data: null }).mockResolvedValueOnce({ version: 1, data: data({ notes: [note("b", 6)] }) });
    service.putAccount.mockRejectedValueOnce(new AccountError(412, "changed", 1)).mockImplementationOnce(async (_t: string, v: number) => v + 1);
    expect(await syncAccount(session(), storage())).toMatchObject({ ok: true, changed: true });
    expect(service.getAccount).toHaveBeenCalledTimes(2);
    expect(sent()[1]!.notes.map((n) => n.id)).toEqual(["b", "a"]);

    service.getAccount.mockReset().mockResolvedValue({ version: 9, data: data({ notes: [note("x", 1)] }) });
    service.putAccount.mockReset().mockRejectedValue(new AccountError(412, "changed", 9));
    writeLocal(storage(), data({ notes: [note("y", 2)] }));
    const result = await syncAccount(session(), storage());
    expect(result).toMatchObject({ ok: false, reason: "failed" });
    expect(service.putAccount).toHaveBeenCalledTimes(3);
    expect(readLocal(storage()).notes.map((n) => n.id).sort()).toEqual(["x", "y"]);
  });
});

describe("another person on the same browser", () => {
  it("does not carry the first account's notes into the second: they are dropped here and never sent", async () => {
    writeLocal(storage(), data({ notes: [note("private", 5, "the first person's")], progress: { git: { updated: 4 } } }));
    storage().setItem(SYNC_KEY, JSON.stringify({ subject: "user-1", version: 3 }));
    service.getAccount.mockResolvedValue({ version: 0, data: null });
    const result = await syncAccount(session({ subject: "user-2" }), storage());
    expect(result).toMatchObject({ ok: true, changed: true });
    expect(service.putAccount).not.toHaveBeenCalled();
    expect(readLocal(storage())).toEqual(emptyData());
    expect(loadMeta(storage())).toEqual({ subject: "user-2", version: 0 });
  });

  it("takes the second account's own notes instead", async () => {
    writeLocal(storage(), data({ notes: [note("private", 5)] }));
    storage().setItem(SYNC_KEY, JSON.stringify({ subject: "user-1", version: 3 }));
    service.getAccount.mockResolvedValue({ version: 2, data: data({ notes: [note("second", 6)] }) });
    await syncAccount(session({ subject: "user-2" }), storage());
    expect(readLocal(storage()).notes.map((n) => n.id)).toEqual(["second"]);
    expect(service.putAccount).not.toHaveBeenCalled();
  });
});

describe("saving switched off", () => {
  it("makes no request while it is off", async () => {
    storage().setItem(SYNC_KEY, JSON.stringify({ subject: "user-1", version: 0, paused: true }));
    writeLocal(storage(), data({ notes: [note("a", 1)] }));
    expect(await syncAccount(session(), storage())).toMatchObject({ ok: true, paused: true });
    expect(service.getAccount).not.toHaveBeenCalled();
    expect(service.putAccount).not.toHaveBeenCalled();
  });
});

describe("when it does not work", () => {
  it("says the sign-in has ended, asking nothing, when there is no token", async () => {
    const result = await syncAccount(session({ token: async () => null }), storage());
    expect(result).toMatchObject({ ok: false, reason: "signed-out" });
    expect(service.getAccount).not.toHaveBeenCalled();
  });

  it("says the same for a 401, and gives each other trouble its own plain words while the notes stay here", async () => {
    writeLocal(storage(), data({ notes: [note("a", 1)] }));
    const cases: Array<[AccountError | Error, string, RegExp]> = [
      [new AccountError(401, "no"), "signed-out", /sign-in has ended/],
      [new AccountError(413, "big"), "failed", /too big/],
      [new AccountError(429, "busy"), "failed", /try again/],
      [new AccountError(503, "down"), "failed", /could not be reached/],
      [new AccountError(0, "offline"), "failed", /could not be reached/],
      [new AccountError(400, "bad"), "failed", /did not work/],
      [new Error("surprise"), "failed", /did not work/],
    ];
    for (const [error, reason, message] of cases) {
      service.getAccount.mockReset().mockRejectedValue(error);
      const result = await syncAccount(session(), storage());
      expect(result, error.message).toMatchObject({ ok: false, reason });
      expect((result as { message: string }).message).toMatch(message);
      expect(readLocal(storage()).notes.map((n) => n.id)).toEqual(["a"]);
    }
  });

  it("does not save to the account what this browser could not keep, and says so", async () => {
    service.getAccount.mockResolvedValue({ version: 1, data: data({ notes: [note("r", 7)] }) });
    const broken = { ...window.localStorage, getItem: (k: string) => window.localStorage.getItem(k), removeItem: (k: string) => window.localStorage.removeItem(k),
      setItem: () => { throw new Error("full"); } } as unknown as Storage;
    const result = await syncAccount(session(), broken);
    expect(result).toMatchObject({ ok: false, reason: "failed" });
    expect((result as { message: string }).message).toMatch(/could not keep the notes/);
    expect(service.putAccount).not.toHaveBeenCalled();
  });

  it("says so where the browser keeps nothing for the site", async () => {
    expect(await syncAccount(session(), null)).toMatchObject({ ok: false, reason: "failed" });
  });
});
