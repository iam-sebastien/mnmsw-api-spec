import { describe, expect, it, vi } from "vitest";
import {
  MAX_STORED_CHARS,
  groupByBook,
  listNotes,
  loadFiles,
  matches,
  parseNotes,
  plural,
  saveFiles,
  shelfGroups,
  toBlocks,
  withFile,
  type Note,
  type NotesFile,
} from "./notes";

const text = (value: string) => ({ kind: "text" as const, text: value });
const code = (value: string) => ({ kind: "code" as const, text: value });

function memory(initial?: string) {
  let held = initial ?? null;
  return {
    getItem: vi.fn(() => held),
    setItem: vi.fn((_key: string, value: string) => {
      held = value;
    }),
    removeItem: vi.fn(() => {
      held = null;
    }),
    get held() {
      return held;
    },
  };
}

describe("answers as blocks", () => {
  it("splits paragraphs on blank lines and keeps line breaks inside one", () => {
    expect(toBlocks("First line\nsecond line\n\n\nNext paragraph\n")).toEqual([text("First line\nsecond line"), text("Next paragraph")]);
  });

  it("keeps a fenced block as written, with its blank lines and indentation, and reads text around it", () => {
    const blocks = toBlocks("Run this:\n```bash\nkubectl get pods\n\n  -o wide\n```\nThen look at the node.");

    expect(blocks).toEqual([text("Run this:"), code("kubectl get pods\n\n  -o wide"), text("Then look at the node.")]);
  });

  it("closes a fence only with the same kind of fence, and lets an unclosed one run to the end", () => {
    expect(toBlocks("~~~\na\n```\nb\n~~~\nafter")).toEqual([code("a\n```\nb"), text("after")]);
    expect(toBlocks("```\nnever closed\nstill code")).toEqual([code("never closed\nstill code")]);
  });

  it("returns nothing for an empty answer, and reads Windows line endings and a byte order mark", () => {
    expect(toBlocks("  \n\n")).toEqual([]);
    expect(toBlocks("\uFEFFone\r\ntwo\r\n\r\nthree")).toEqual([text("one\ntwo"), text("three")]);
  });
});

describe("notes from Markdown and text", () => {
  it("takes each ## heading as a question and the text under it as the answer, in a book named after the file", () => {
    const { notes, problem } = parseNotes("linux-networking.md", "## What is a socket?\nAn endpoint.\n\n## What is DNS?\nNames to addresses.");

    expect(problem).toBeUndefined();
    expect(notes).toEqual([
      { book: "Linux networking", question: "What is a socket?", answer: [text("An endpoint.")] },
      { book: "Linux networking", question: "What is DNS?", answer: [text("Names to addresses.")] },
    ]);
  });

  it("lets a # heading above the questions name the book, as often as the file needs", () => {
    const { notes } = parseNotes("all.md", "# Linux\n## Q1\nA1\n# Git\n## Q2\nA2\n## Q3\nA3");

    expect(notes.map((note) => [note.book, note.question])).toEqual([["Linux", "Q1"], ["Git", "Q2"], ["Git", "Q3"]]);
  });

  it("keeps deeper headings inside the answer, and a # in a file with no ## is a question", () => {
    const deeper = parseNotes("a.md", "## Q\nIntro\n### Detail\nMore").notes;
    expect(deeper).toHaveLength(1);
    expect(deeper[0]?.answer).toEqual([text("Intro\n### Detail\nMore")]);

    const flat = parseNotes("kube-notes.txt", "# Q1\nA1\n# Q2\nA2").notes;
    expect(flat.map((note) => [note.book, note.question])).toEqual([["Kube notes", "Q1"], ["Kube notes", "Q2"]]);
  });

  it("does not take a heading inside a code fence for a question", () => {
    const { notes } = parseNotes("a.md", "## Q\n```md\n## Not a question\n```\nafter");

    expect(notes).toHaveLength(1);
    expect(notes[0]?.answer).toEqual([code("## Not a question"), text("after")]);
  });

  it("keeps a question that has no answer yet, drops closing hashes and reads any case of the ending", () => {
    const { notes } = parseNotes("Notes.MD", "## Unanswered ##\n## Next\nx");

    expect(notes).toEqual([
      { book: "Notes", question: "Unanswered", answer: [] },
      { book: "Notes", question: "Next", answer: [text("x")] },
    ]);
  });

  it("says what is missing when there is no heading, and refuses other kinds of file", () => {
    expect(parseNotes("a.md", "just some text").problem).toMatch(/Start each question with a ## heading/);
    expect(parseNotes("a.md", "").notes).toEqual([]);
    expect(parseNotes("photo.png", "## Q\nA").problem).toMatch(/Only \.md, \.markdown, \.txt, \.json and \.pdf/);
    expect(parseNotes("README", "## Q\nA").problem).toMatch(/Only \.md/);
  });
});

describe("notes from JSON", () => {
  it("reads a list of questions with an answer as text or as paragraphs, and an optional book", () => {
    const source = JSON.stringify([
      { question: "What is a pod?", answer: "The smallest unit.", book: "Kubernetes" },
      { question: "What is a node?", answer: ["A machine.", "It runs pods."] },
    ]);

    const { notes, skipped, problem } = parseNotes("my-notes.json", source);

    expect(problem).toBeUndefined();
    expect(skipped).toBe(0);
    expect(notes).toEqual([
      { book: "Kubernetes", question: "What is a pod?", answer: [text("The smallest unit.")] },
      { book: "My notes", question: "What is a node?", answer: [text("A machine."), text("It runs pods.")] },
    ]);
  });

  it("counts entries it cannot use instead of failing the file", () => {
    const { notes, skipped } = parseNotes("a.json", JSON.stringify([{ question: "Q", answer: "A" }, { answer: "no question" }, "text", null, { question: "  " }]));

    expect(notes).toHaveLength(1);
    expect(skipped).toBe(4);
  });

  it("explains a file that is not JSON, not a list, or has nothing usable", () => {
    expect(parseNotes("a.json", "{nope").problem).toBe("This is not valid JSON.");
    expect(parseNotes("a.json", '{"question":"Q"}').problem).toMatch(/list of objects/);
    expect(parseNotes("a.json", "[]").problem).toMatch(/None of the entries/);
    expect(parseNotes("a.json", '[{"answer":"x"}]').problem).toMatch(/None of the entries/);
  });

  it("treats an answer of the wrong type as no answer, and keeps text that looks like markup as plain text", () => {
    const { notes } = parseNotes("a.json", JSON.stringify([{ question: "<img src=x onerror=alert(1)>", answer: 42 }]));

    expect(notes[0]).toEqual({ book: "A", question: "<img src=x onerror=alert(1)>", answer: [] });
  });
});

describe("finding notes", () => {
  const files: NotesFile[] = [
    { name: "a.md", notes: [{ book: "Linux", question: "What is a socket?", answer: [text("An endpoint for talking.")] }, { book: "Git", question: "What is a rebase?", answer: [code("git rebase main")] }] },
    { name: "b.md", notes: [{ book: "Linux", question: "What is DNS?", answer: [text("Names to addresses.")] }] },
  ];

  it("lists every note once, with a key for where it came from, and groups them by book in the order first added", () => {
    const listed = listNotes(files);

    expect(listed.map((one) => one.key)).toEqual(["0-0", "0-1", "1-0"]);
    expect(groupByBook(listed).map((group) => [group.book, group.listed.map((one) => one.note.question)])).toEqual([
      ["Linux", ["What is a socket?", "What is DNS?"]],
      ["Git", ["What is a rebase?"]],
    ]);
  });

  it("matches when every word is in the book, the question or the answer, in any case", () => {
    const [socket, rebase] = files[0]!.notes as [Note, Note];

    expect(matches(socket, "")).toBe(true);
    expect(matches(socket, "  ")).toBe(true);
    expect(matches(socket, "LINUX endpoint")).toBe(true);
    expect(matches(socket, "linux rebase")).toBe(false);
    expect(matches(rebase, "git rebase main")).toBe(true);
  });

  it("replaces a file of the same name where it was, and adds a new name last", () => {
    const again: NotesFile = { name: "a.md", notes: [] };
    const other: NotesFile = { name: "c.md", notes: [] };

    expect(withFile(files, again).map((one) => one.name)).toEqual(["a.md", "b.md"]);
    expect(withFile(files, again)[0]).toBe(again);
    expect(withFile(files, other).map((one) => one.name)).toEqual(["a.md", "b.md", "c.md"]);
  });

  it("makes a shelf heading of each file, with its books in order and how many of the file's notes each has", () => {
    const mixed: NotesFile[] = [
      { name: "a.md", notes: [{ book: "Linux", question: "1", answer: [] }, { book: "Git", question: "2", answer: [] }, { book: "Linux", question: "3", answer: [] }] },
      { name: "b.md", notes: [{ book: "Linux", question: "4", answer: [] }] },
    ];

    expect(shelfGroups(mixed)).toEqual([
      { label: "a.md", books: [{ name: "Linux", count: 2 }, { name: "Git", count: 1 }] },
      { label: "b.md", books: [{ name: "Linux", count: 1 }] },
    ]);
    expect(shelfGroups([])).toEqual([]);
  });

  it("counts in the right number", () => {
    expect(plural(1, "note")).toBe("1 note");
    expect(plural(0, "note")).toBe("0 notes");
    expect(plural(2, "entry", "entries")).toBe("2 entries");
  });
});

describe("keeping notes in the browser", () => {
  const files: NotesFile[] = [{ name: "a.md", notes: [{ book: "Linux", question: "Q", answer: [text("A")] }] }];

  it("saves and loads them again exactly", () => {
    const storage = memory();

    expect(saveFiles(storage, files)).toBe("saved");
    expect(loadFiles(storage)).toEqual(files);
  });

  it("removes the key when nothing is left, so an empty page leaves nothing behind", () => {
    const storage = memory();
    saveFiles(storage, files);

    expect(saveFiles(storage, [])).toBe("saved");
    expect(storage.removeItem).toHaveBeenCalled();
    expect(storage.held).toBeNull();
  });

  it("refuses what is over the limit without touching what was kept", () => {
    const storage = memory();
    const big: NotesFile[] = [{ name: "big.md", notes: [{ book: "B", question: "Q", answer: [text("x".repeat(MAX_STORED_CHARS))] }] }];

    expect(saveFiles(storage, big)).toBe("too-big");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("reports a browser that will not store, whether it throws or has no storage at all", () => {
    const full = { setItem: () => { throw new DOMException("full", "QuotaExceededError"); }, removeItem: () => undefined };

    expect(saveFiles(full, files)).toBe("refused");
    expect(saveFiles(null, files)).toBe("refused");
  });

  it("starts empty from anything that is not exactly what it wrote", () => {
    expect(loadFiles(null)).toEqual([]);
    expect(loadFiles(memory())).toEqual([]);
    for (const wrong of ["not json", "{}", "[1]", '[{"name":"a"}]', '[{"name":"a","notes":[{"book":"b","question":"q","answer":[{"kind":"html","text":"<b>"}]}]}]', '[{"name":"a","notes":[{"book":"b","question":1,"answer":[]}]}]']) {
      expect(loadFiles(memory(wrong)), wrong).toEqual([]);
    }
    expect(loadFiles({ getItem: () => { throw new Error("blocked"); } })).toEqual([]);
  });
});
