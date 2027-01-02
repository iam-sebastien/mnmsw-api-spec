import { describe, expect, it } from "vitest";
import type { NoteEntry } from "@/content/notebook";
import { cleanData, emptyData, MAX_DELETIONS, mergeAccount, sameData, type AccountData } from "./data";

const note = (id: string, updated: number, extra: Partial<NoteEntry> = {}): NoteEntry =>
  ({ id, title: `Note ${id}`, category: "Learning", tags: [], body: "", updated, ...extra });
const data = (parts: Partial<AccountData> = {}): AccountData => ({ ...emptyData(), ...parts });

describe("merging this browser's copy with the account's", () => {
  it("keeps every note from both sides, newest first", () => {
    const merged = mergeAccount(data({ notes: [note("a", 10)] }), data({ notes: [note("b", 20)] }));
    expect(merged.notes.map((n) => n.id)).toEqual(["b", "a"]);
  });

  it("keeps a note's newest edit, and this browser's where both were saved at the same moment", () => {
    const merged = mergeAccount(data({ notes: [note("a", 10, { body: "mine" })] }), data({ notes: [note("a", 30, { body: "theirs" })] }));
    expect(merged.notes).toEqual([note("a", 30, { body: "theirs" })]);
    const tie = mergeAccount(data({ notes: [note("a", 5, { body: "mine" })] }), data({ notes: [note("a", 5, { body: "theirs" })] }));
    expect(tie.notes[0]!.body).toBe("mine");
  });

  it("does not bring back a note that was deleted after its last edit, on either side", () => {
    const fromAccount = mergeAccount(data({ notes: [note("a", 10)] }), data({ deleted: { a: 20 } }));
    expect(fromAccount.notes).toEqual([]);
    expect(fromAccount.deleted).toEqual({ a: 20 });
    const fromHere = mergeAccount(data({ deleted: { a: 20 } }), data({ notes: [note("a", 10)] }));
    expect(fromHere.notes).toEqual([]);
  });

  it("brings a note back that was edited after it was deleted, and forgets the deletion", () => {
    const merged = mergeAccount(data({ notes: [note("a", 30)] }), data({ deleted: { a: 20 } }));
    expect(merged.notes.map((n) => n.id)).toEqual(["a"]);
    expect(merged.deleted).toEqual({});
  });

  it("remembers a deletion at its latest time", () => {
    expect(mergeAccount(data({ deleted: { a: 5 } }), data({ deleted: { a: 9, b: 2 } })).deleted).toEqual({ a: 9, b: 2 });
  });

  it("keeps only the newest deletions when there are too many", () => {
    const deleted = Object.fromEntries(Array.from({ length: MAX_DELETIONS + 5 }, (_, i) => [`n${i}`, i + 1]));
    const kept = mergeAccount(data({ deleted }), null).deleted;
    expect(Object.keys(kept)).toHaveLength(MAX_DELETIONS);
    expect(kept.n0).toBeUndefined();
    expect(kept[`n${MAX_DELETIONS + 4}`]).toBe(MAX_DELETIONS + 5);
  });

  it("keeps the side of a learning path that was ticked last, path by path", () => {
    const merged = mergeAccount(
      data({ progress: { kubernetes: { revise: true, updated: 50 }, linux: { updated: 5 } } }),
      data({ progress: { kubernetes: { updated: 10 }, linux: { revise: true, updated: 9 }, git: { updated: 1 } } }),
    );
    expect(merged.progress).toEqual({ kubernetes: { revise: true, updated: 50 }, linux: { revise: true, updated: 9 }, git: { updated: 1 } });
  });

  it("is the same whichever side asks, and changes nothing when the sides already agree", () => {
    const a = data({ notes: [note("a", 1), note("c", 3)], deleted: { x: 2 }, progress: { git: { updated: 4 } } });
    const b = data({ notes: [note("b", 2), note("c", 3)], deleted: { y: 7 }, progress: { git: { updated: 6 } } });
    expect(sameData(mergeAccount(a, b), mergeAccount(b, a))).toBe(true);
    const merged = mergeAccount(a, b);
    expect(sameData(mergeAccount(merged, merged), merged)).toBe(true);
    expect(mergeAccount(a, null).notes).toEqual([note("c", 3), note("a", 1)]);
  });
});

describe("telling whether two copies say the same", () => {
  it("ignores the order of notes and keys", () => {
    const a = data({ notes: [note("a", 1), note("b", 2)], progress: { git: { revise: true, updated: 3 } } });
    const b = data({ notes: [note("b", 2), note("a", 1)], progress: { git: { updated: 3, revise: true } } });
    expect(sameData(a, b)).toBe(true);
    expect(sameData(a, data({ notes: [note("a", 1), note("b", 3)], progress: a.progress }))).toBe(false);
  });
});

describe("reading what the account service sent", () => {
  it("treats it as data: notes, deletions and ticks are each checked", () => {
    const clean = cleanData({
      notes: [{ id: "a", title: "T", body: "B", category: "Nonsense", tags: ["X", 3], updated: 12 }, "text", { id: 1 }],
      deleted: { a: 5, b: "soon", "": 1, c: Number.NaN },
      progress: { kubernetes: { revise: true, updated: 3, extra: "x" }, "not-a-path": { revise: true } },
    })!;
    expect(clean.notes).toEqual([{ id: "a", title: "T", body: "B", category: "Learning", tags: ["x"], updated: 12 }]);
    expect(clean.deleted).toEqual({ a: 5 });
    expect(clean.progress).toEqual({ kubernetes: { revise: true, updated: 3 } });
  });

  it("gives nothing for what is not a record, and empty parts for a record without them", () => {
    for (const raw of [null, "x", 3, [], undefined]) expect(cleanData(raw)).toBeNull();
    expect(cleanData({})).toEqual(emptyData());
  });
});
