import { describe, expect, it } from "vitest";
import {
  ALL_CATEGORIES,
  ALL_TAGS,
  LIMITS,
  MAX_STORED_CHARS,
  STORAGE_KEY,
  TEMPLATES,
  backupText,
  cleanNote,
  cleanTags,
  loadNotes,
  mergeBackup,
  parseBackup,
  saveNotes,
  snippet,
  tagsOf,
  visibleNotes,
  type NoteEntry,
} from "./notebook";

const note = (id: string, over: Partial<NoteEntry> = {}): NoteEntry => ({ id, title: `Title ${id}`, category: "Learning", tags: [], body: "", updated: 1, ...over });

describe("cleaning what comes from storage or a file", () => {
  it("keeps a note that has an id, a title and a body, and cuts every field to its limit", () => {
    const clean = cleanNote({ id: "x".repeat(200), title: "t".repeat(500), category: "Reference", tags: ["A", " a ", "b"], body: "b".repeat(LIMITS.body + 5), updated: 7 });
    expect(clean?.id).toHaveLength(LIMITS.id);
    expect(clean?.title).toHaveLength(LIMITS.title);
    expect(clean?.body).toHaveLength(LIMITS.body);
    expect(clean).toMatchObject({ category: "Reference", tags: ["a", "b"], updated: 7 });
  });

  it("turns an unknown category into Learning and a missing time into now, and drops what is not a note", () => {
    expect(cleanNote({ id: "a", title: "t", body: "", category: "Secrets" })?.category).toBe("Learning");
    expect(cleanNote({ id: "a", title: "t", body: "" })?.updated).toBeGreaterThan(1_000_000_000_000);
    for (const bad of [null, "text", 4, [], {}, { id: "", title: "t", body: "" }, { id: "a", title: 1, body: "" }, { id: "a", title: "t" }]) {
      expect(cleanNote(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("keeps tags lower case, without blanks or repeats, at most twenty of at most forty characters", () => {
    expect(cleanTags(["  Kubernetes ", "", "kubernetes", 4, "Net"])).toEqual(["kubernetes", "net"]);
    expect(cleanTags(Array.from({ length: 30 }, (_, at) => `t${at}`))).toHaveLength(LIMITS.tags);
    expect(cleanTags(["x".repeat(90)])[0]).toHaveLength(LIMITS.tag);
  });

  it("never turns a note into markup: a title of tags stays text", () => {
    expect(cleanNote({ id: "a", title: "<img src=x onerror=alert(1)>", body: "<script>1</script>" })).toMatchObject({ title: "<img src=x onerror=alert(1)>", body: "<script>1</script>" });
  });
});

describe("keeping notes", () => {
  const store = (initial?: string) => {
    const data = new Map<string, string>(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
    return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  };

  it("reads back what was saved, and reads nothing from a missing, broken or foreign value", () => {
    const kept = store();
    expect(saveNotes(kept, [note("a")])).toBe("saved");
    expect(loadNotes(kept)).toEqual([note("a")]);
    expect(loadNotes(null)).toEqual([]);
    expect(loadNotes(store())).toEqual([]);
    expect(loadNotes(store("{not json"))).toEqual([]);
    expect(loadNotes(store('{"a":1}'))).toEqual([]);
    expect(loadNotes(store('[{"id":"a","title":"t","body":"b"},{"no":"id"}]'))).toHaveLength(1);
  });

  it("changes nothing when the notes are too big, and says so when the browser refuses", () => {
    const kept = store();
    expect(saveNotes(kept, [note("a", { body: "x".repeat(MAX_STORED_CHARS) })])).toBe("too-big");
    expect(kept.data.size).toBe(0);
    expect(saveNotes(null, [])).toBe("refused");
    expect(saveNotes({ setItem: () => { throw new Error("full"); } }, [note("a")])).toBe("refused");
  });
});

describe("backup files", () => {
  it("writes a named, versioned file that reads back as the same notes", () => {
    const notes = [note("a", { tags: ["x"] }), note("b")];
    expect(JSON.parse(backupText(notes))).toMatchObject({ app: "bashdojo-notes", version: 1 });
    expect(parseBackup(backupText(notes))).toEqual(notes);
  });

  it("reads a bare list and an object with a list, leaves out what has no text, and refuses anything else", () => {
    expect(parseBackup('[{"id":"a","title":"t","body":"b"},{"id":"b"}]')).toHaveLength(1);
    expect(parseBackup('{"notes":[{"id":"a","title":"t","body":"b"}]}')).toHaveLength(1);
    for (const bad of ["", "nope", "{}", '{"notes":"x"}', "4", "null"]) expect(parseBackup(bad), bad).toBeNull();
  });

  it("adds new notes in front and leaves the ones already here as they are", () => {
    const kept = [note("a", { title: "mine" })];
    const { notes, added, already } = mergeBackup(kept, [note("a", { title: "theirs" }), note("b"), note("b"), note("c")]);
    expect(notes.map((one) => one.id)).toEqual(["b", "c", "a"]);
    expect(notes.find((one) => one.id === "a")?.title).toBe("mine");
    expect([added, already]).toEqual([2, 2]);
  });
});

describe("finding notes", () => {
  const notes = [
    note("old", { title: "Pods", body: "Restart policy", tags: ["kubernetes"], updated: 1 }),
    note("new", { title: "Outage", category: "Production", body: "The pods were evicted", tags: ["incident", "kubernetes"], updated: 9 }),
    note("mid", { title: "Cheat", category: "Reference", body: "$ kubectl get pods", tags: ["cli"], updated: 5 }),
  ];

  it("lists the newest first and needs every word, in the title, the text or the tags, in any case", () => {
    const all = { query: "", category: ALL_CATEGORIES, tag: ALL_TAGS };
    expect(visibleNotes(notes, all).map((one) => one.id)).toEqual(["new", "mid", "old"]);
    expect(visibleNotes(notes, { ...all, query: "PODS" }).map((one) => one.id)).toEqual(["new", "mid", "old"]);
    expect(visibleNotes(notes, { ...all, query: "pods evicted" }).map((one) => one.id)).toEqual(["new"]);
    expect(visibleNotes(notes, { ...all, query: "incident" }).map((one) => one.id)).toEqual(["new"]);
    expect(visibleNotes(notes, { ...all, query: "nothing like it" })).toEqual([]);
  });

  it("narrows by category and by tag, and lists the tags in use once each, in order", () => {
    expect(visibleNotes(notes, { query: "", category: "Reference", tag: ALL_TAGS }).map((one) => one.id)).toEqual(["mid"]);
    expect(visibleNotes(notes, { query: "", category: ALL_CATEGORIES, tag: "kubernetes" }).map((one) => one.id)).toEqual(["new", "old"]);
    expect(tagsOf(notes)).toEqual(["cli", "incident", "kubernetes"]);
  });

  it("shows the start of a note on its card as one line, or says it is empty", () => {
    expect(snippet("a\n\n  b\tc")).toBe("a b c");
    expect(snippet("x".repeat(400))).toHaveLength(160);
    expect(snippet(" \n ")).toBe("Empty note");
  });
});

describe("templates", () => {
  it("are four starting points, each in a known category with its headings to fill in", () => {
    expect(TEMPLATES.map((one) => one.name)).toEqual(["Learning note", "Incident write-up", "Debugging log", "Command cheat sheet"]);
    for (const template of TEMPLATES) expect(template.body.length).toBeGreaterThan(0);
  });
});
