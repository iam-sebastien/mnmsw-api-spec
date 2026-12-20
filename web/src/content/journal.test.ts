import { describe, expect, it } from "vitest";
import { JOURNAL_ENTRIES, formatEntryDate, parseJournalEntry, slugFromPath, sortEntries, type JournalEntry } from "./journal";

const VALID = `---
title: A title
date: 2026-12-01
summary: One line.
tags: CI, Trivy ,
---

Body with a [link](https://example.com).
`;

describe("journal entries", () => {
  it("formats an entry date the same way in every time zone", () => {
    expect(formatEntryDate("2026-12-01")).toBe("December 1, 2026");
  });

  it("parses front matter and keeps the Markdown body", () => {
    const entry = parseJournalEntry("a-title", VALID.replace(/\n/g, "\r\n"));
    expect(entry).toMatchObject({ slug: "a-title", title: "A title", date: "2026-12-01", summary: "One line.", tags: ["CI", "Trivy"] });
    expect(entry.body).toBe("Body with a [link](https://example.com).");
  });

  it("treats tags as optional", () => {
    expect(parseJournalEntry("x", VALID.replace("tags: CI, Trivy ,\n", "")).tags).toEqual([]);
  });

  it("rejects entries without front matter, a required field, or an ISO date", () => {
    expect(() => parseJournalEntry("x", "# no front matter")).toThrow(/no front matter/);
    expect(() => parseJournalEntry("x", VALID.replace("summary: One line.\n", ""))).toThrow(/missing "summary"/);
    expect(() => parseJournalEntry("x", VALID.replace("2026-12-01", "1 Dec 2026"))).toThrow(/YYYY-MM-DD/);
  });

  it("derives the anchor from the file name without its date", () => {
    expect(slugFromPath("./journal/2026-12-16-the-scan-that-never-ran.md")).toBe("the-scan-that-never-ran");
    expect(slugFromPath("notes.md")).toBe("notes");
  });

  it("lists the newest entry first and same-day entries by title", () => {
    const entry = (title: string, date: string): JournalEntry => ({ slug: title, title, date, summary: "", tags: [], body: "" });
    const sorted = sortEntries([entry("b", "2026-12-01"), entry("c", "2026-12-02"), entry("a", "2026-12-01")]);
    expect(sorted.map((item) => item.title)).toEqual(["c", "a", "b"]);
  });

  it("loads the published entries, each with a link to the pull request it came from", () => {
    expect(JOURNAL_ENTRIES.length).toBeGreaterThanOrEqual(3);
    for (const item of JOURNAL_ENTRIES) {
      expect(item.body, item.slug).toMatch(/https:\/\/github\.com\/iam-sebastien\/[\w-]+\/pull\/\d+/);
    }
  });
});
