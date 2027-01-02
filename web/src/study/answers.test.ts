import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import { BOOKS, TOTALS, loadBook } from "./books";
import { ANSWER_TAGS, loadAnswers, splitAnswer, type Answer } from "./answers";

/** The tags an answer may use. The answers are drawn as HTML, so the data is held to the few tags a written answer needs (the list the page itself lets through). */
const TAGS = ANSWER_TAGS;
const DIAGRAMS = ["flowchart", "sequenceDiagram", "stateDiagram-v2"];

async function everything() {
  const all: Record<string, Answer[]> = {};
  for (const book of BOOKS) all[book.slug] = await loadAnswers(book.slug);
  return all;
}

let server: ReturnType<typeof stubGatedServer>;
beforeEach(() => {
  server = stubGatedServer();
});
afterEach(endGatedServer);

describe("the answers", () => {
  it("are one for every question of every book, in the order of the book's rows", async () => {
    const all = await everything();
    for (const book of BOOKS) {
      const rows = await loadBook(book.slug);
      expect(all[book.slug], book.slug).toHaveLength(rows.length);
    }
    const answers = Object.values(all).flat();
    expect(answers).toHaveLength(TOTALS.questions);
    expect(answers.filter((answer) => answer.mmd)).toHaveLength(TOTALS.diagrams);
  }, 30_000);

  it("each begin with a one-line takeaway paragraph, then say more", async () => {
    const all = await everything();
    for (const [slug, answers] of Object.entries(all)) {
      answers.forEach((answer, at) => {
        const { lead } = splitAnswer(answer.html);
        expect(lead, `${slug} ${at + 1}`).toMatch(/^<p>/);
        expect(lead.replace(/<[^>]+>/g, "").trim().length, `${slug} ${at + 1}`).toBeGreaterThan(10);
        expect(answer.html.replace(/<[^>]+>/g, "").trim().length, `${slug} ${at + 1}`).toBeGreaterThan(40);
      });
    }
  }, 30_000);

  it("are plain markup: a short list of tags, no links, no scripts, no attributes but a code block's language", async () => {
    const all = await everything();
    for (const [slug, answers] of Object.entries(all)) {
      answers.forEach((answer, at) => {
        const where = `${slug} ${at + 1}`;
        for (const tag of answer.html.matchAll(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g)) {
          expect(TAGS.has(tag[2]!.toLowerCase()), `${where}: <${tag[2]}>`).toBe(true);
          if (tag[3]!.trim()) expect(tag[3], where).toMatch(/^\s+class="language-[a-z0-9]+"$/);
        }
        expect(answer.html, where).not.toMatch(/javascript:|data-s=/i);
      });
    }
  }, 30_000);

  it("end where the answer ends: no stray piece of the page they were copied from, and no tag left open", async () => {
    // Three answers once ended with \n3b:T5fe,<p><sp and fourteen more with \n52:T: the start of the next block of the stream the text was taken from.
    const all = await everything();
    for (const [slug, answers] of Object.entries(all)) {
      answers.forEach((answer, at) => {
        const where = `${slug} ${at + 1}`;
        expect(answer.html, where).not.toMatch(/(^|\n)[0-9a-f]{1,4}:[A-Za-z$@]/);
        expect(answer.html, where).not.toMatch(/<\/?[a-zA-Z][^>]*$/);
        expect(answer.html.trimEnd(), where).toMatch(/<\/(p|pre|ul|ol|table)>$/);
        expect(answer.mmd ?? "", where).not.toMatch(/(^|\n)[0-9a-f]{1,4}:T/);
      });
    }
  }, 30_000);

  it("draw as the kinds of diagram the page knows, and name no address of this site or its owner", async () => {
    const all = await everything();
    for (const [slug, answers] of Object.entries(all)) {
      answers.forEach((answer, at) => {
        const where = `${slug} ${at + 1}`;
        if (answer.mmd) {
          expect(DIAGRAMS.some((kind) => answer.mmd!.startsWith(kind)), `${where}: ${answer.mmd.slice(0, 30)}`).toBe(true);
          expect(answer.mmd, where).not.toMatch(/^\s*click\s/m);
        }
        expect(`${answer.html}\n${answer.mmd ?? ""}`, where).not.toMatch(/10\.10\.10\.|\.ts\.net|lab\.internal|\.svc\.cluster\.local\.?\s*lab|\/Users\/|escbash|discord|youtube|udemy/i);
        // Addresses such as git@github.com and alice@example.com are examples; a personal mailbox is not.
        expect(`${answer.html}\n${answer.mmd ?? ""}`, where).not.toMatch(/@(gmail|googlemail|outlook|hotmail|yahoo|icloud|proton|protonmail)\./i);
      });
    }
  }, 30_000);

  it("are fetched once however many pages ask, and a book that the server does not have is a failure, not an empty book", async () => {
    expect(loadAnswers("linux")).toBe(loadAnswers("linux"));
    await loadAnswers("linux");
    expect(server.mock.calls.map(([address]) => String(address))).toEqual(["/api/study/answers/linux"]);
    await expect(loadAnswers("not-a-book")).rejects.toThrow(/could not be read \(404\)/);
  });
});

describe("splitAnswer", () => {
  it("takes the first paragraph as the takeaway and leaves the rest", () => {
    expect(splitAnswer("<p>One line.</p>\n<p>More.</p>")).toEqual({ lead: "<p>One line.</p>", rest: "\n<p>More.</p>" });
  });

  it("has no takeaway for an answer that does not start with a paragraph", () => {
    expect(splitAnswer("<ul><li>x</li></ul>")).toEqual({ lead: "", rest: "<ul><li>x</li></ul>" });
  });
});
