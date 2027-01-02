import { readFileSync, readdirSync, statSync } from "node:fs";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import { stageLayout } from "./reader/layout";
import { PageSheet } from "./reader/PageSheet";
import { AnswerBody } from "./AnswerBody";
import { BOOKS } from "./books";
import { ANSWER_TAGS, loadAnswers, safeAnswerHtml, splitAnswer } from "./answers";

/**
 * Where HTML goes into these pages, and what stands in front of it.
 *
 * - An answer's text (AnswerBody, and PageSheet in the reader) comes from app/study_data/answers/<book>.json, files of this repository that
 *   the server sends to a signed-in visitor (never anything a visitor typed or a URL they chose). Both places take it from splitAnswer, which lets through only
 *   the tags in ANSWER_TAGS (answers.ts) and turns anything else into the words of itself.
 * - A diagram's picture (MermaidDiagram) is the SVG that Mermaid draws from the diagram's text, which is also in those files, with
 *   Mermaid's own `securityLevel: "strict"` (its labels are cleaned and it lets no `click` handler or link through).
 */

/** Hostile text of the kinds that run: a script, an event handler, a javascript: link, and the tricks that hide them. */
const HOSTILE = [
  `<script>window.__hit = 1</script>`,
  `<img src=x onerror="window.__hit = 2">`,
  `<a href="javascript:window.__hit = 3">open</a>`,
  `<p onclick="window.__hit = 4">click</p>`,
  `<p/onmouseover=window.__hit=5>hover</p>`,
  `<svg/onload=window.__hit=6>`,
  `<iframe srcdoc="<script>parent.__hit = 7</script>"></iframe>`,
  `<code class="language-x" onclick="window.__hit = 8">x</code>`,
  `<code class="language-x" style="x">x</code>`,
  `<style>body{display:none}</style>`,
  `<math><mtext><table><mglyph><style><img src=x onerror=window.__hit=9>`,
  `<a\nhref=javascript:window.__hit=10>x</a>`,
  `<scr<script>ipt>window.__hit = 11</scr</script>ipt>`,
  `<SCRIPT SRC=//x.example/a.js></SCRIPT>`,
  `<script src=x`,
  `<p title=">"><img src=x onerror=window.__hit=12>`,
  `<object data="javascript:window.__hit=13"></object><embed src="javascript:window.__hit=14">`,
  `<form action="javascript:window.__hit=15"><button formaction="javascript:window.__hit=16">x</button></form>`,
  `<base href="//x.example/"><meta http-equiv="refresh" content="0;url=//x.example/">`,
  `</p onclick="window.__hit=17"><p>x</p>`,
];

/** The boxes that hold an answer's text: AnswerBody's lead and rest, and the reader's lead and rest. */
const ANSWER_BOXES = ".study-answer__lead, .study-answer__text, .rdr-lead, .rdr-rest";

/** What is left inside an answer's boxes once a hostile answer is drawn: nothing that runs, loads or navigates, and no attribute at all but a code block's language and translate="no". */
function inspect(root: HTMLElement) {
  const found: string[] = [];
  const boxes = root.querySelectorAll(ANSWER_BOXES);
  if (boxes.length === 0) found.push("no box for the answer");
  for (const box of boxes) {
    for (const el of box.querySelectorAll("*")) {
      const name = el.tagName.toLowerCase();
      if (!ANSWER_TAGS.has(name)) found.push(`<${name}>`);
      for (const attribute of el.getAttributeNames()) {
        const language = name === "code" && attribute === "class" && /^language-[a-z0-9]+$/.test(el.getAttribute("class") ?? "");
        const noTranslate = (name === "code" || name === "pre") && attribute === "translate" && el.getAttribute("translate") === "no";
        if (!language && !noTranslate) found.push(`${name}[${attribute}]`);
      }
    }
  }
  return found;
}

beforeEach(() => {
  stubGatedServer();
});
afterEach(endGatedServer);

describe("an answer's HTML before it is put into the page", () => {
  it("is left exactly as it is when it is one of the real answers: the lock changes nothing that is real", async () => {
    let checked = 0;
    for (const book of BOOKS) {
      for (const [at, answer] of (await loadAnswers(book.slug)).entries()) {
        // Only a code block and a `pre` change: each gains translate="no".
        expect(safeAnswerHtml(answer.html).replace(/ translate="no"/g, ""), `${book.slug} ${at + 1}`).toBe(answer.html);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(1000);
  }, 60_000);

  it("turns a tag that is not on the list, or that carries an attribute, into the words of itself", () => {
    expect(safeAnswerHtml("<p>a</p><script>x</script>")).toBe("<p>a</p>&lt;script&gt;x&lt;/script&gt;");
    expect(safeAnswerHtml(`<p onclick="x">a</p>`)).toBe(`&lt;p onclick="x"&gt;a</p>`);
    expect(safeAnswerHtml(`<code class="language-bash">a</code>`)).toBe(`<code translate="no" class="language-bash">a</code>`);
    expect(safeAnswerHtml("<pre><code>a</code></pre><p>b</p>")).toBe(`<pre translate="no"><code translate="no">a</code></pre><p>b</p>`);
    expect(safeAnswerHtml(`<code class="language-bash" id="x">a</code>`)).toBe(`&lt;code class="language-bash" id="x"&gt;a</code>`);
    expect(safeAnswerHtml(`<p class="language-bash">a</p>`)).toBe(`&lt;p class="language-bash"&gt;a</p>`);
    expect(safeAnswerHtml(`<script src=x`)).toBe(`&lt;script src=x`);
    expect(safeAnswerHtml("a &lt; b and 1 < 2 and <3")).toBe("a &lt; b and 1 < 2 and <3");
  });

  it("leaves no `<` that could open a tag outside the list, whatever is thrown at it", () => {
    for (const text of HOSTILE) {
      const safe = safeAnswerHtml(text);
      for (const tag of safe.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>?/g)) {
        expect([...ANSWER_TAGS], `${text} -> ${safe}`).toContain(tag[2]);
        expect(tag[3]!.trim(), `${text} -> ${safe}`).toBe("");
      }
    }
  });

  it("is what both places that draw an answer are given", () => {
    for (const text of HOSTILE) {
      const { lead, rest } = splitAnswer(`<p>Takeaway.</p>${text}`);
      expect(lead).toBe("<p>Takeaway.</p>");
      expect(rest).toBe(safeAnswerHtml(text));
    }
  });
});

describe("a hostile answer drawn by the two places that draw one", () => {
  const item = { n: 1, title: "Q", level: null, companies: [], more: 0 };
  const layout = stageLayout(1280, 800, true);

  it("in a list (AnswerBody) puts no script, handler, link, frame or style into the page and runs nothing", () => {
    for (const text of HOSTILE) {
      (window as unknown as { __hit?: number }).__hit = 0;
      const { container, unmount } = render(<AnswerBody answer={{ html: `<p>Takeaway.</p>${text}` }} title="Q" />);
      expect(inspect(container), text).toEqual([]);
      expect(container.textContent, text).toContain("Takeaway.");
      expect((window as unknown as { __hit?: number }).__hit, text).toBe(0);
      unmount();
    }
  });

  it("in the reader (PageSheet) puts no script, handler, link, frame or style into the page and runs nothing", () => {
    for (const text of HOSTILE) {
      (window as unknown as { __hit?: number }).__hit = 0;
      const { container, unmount } = render(
        <PageSheet side="left" item={{ ...item, html: `<p>Takeaway.</p>${text}` }} bookTitle="Book" column={0} pageCount={1} pageStart={0} layout={layout} />,
      );
      expect(inspect(container), text).toEqual([]);
      expect((window as unknown as { __hit?: number }).__hit, text).toBe(0);
      unmount();
    }
  });

  it("shows what was refused as plain words, so nothing a reader was told is silently dropped", () => {
    const { container } = render(<AnswerBody answer={{ html: `<p>Takeaway.</p><a href="javascript:x">open</a>` }} title="Q" />);
    expect(container.textContent).toContain(`<a href="javascript:x">open`);
    expect(container.querySelector("a")).toBeNull();
  });
});

describe("every place that writes HTML into a page", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = `${dir}/${name}`;
      if (statSync(path).isDirectory()) return name === "node_modules" ? [] : files(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("is exactly the five that are known, each given the split answer or Mermaid's drawing and nothing else", () => {
    const uses: string[] = [];
    for (const path of files("src")) {
      const code = readFileSync(path, "utf8");
      for (const hit of code.matchAll(/dangerouslySetInnerHTML=\{\{\s*__html:\s*([^}]+?)\s*\}\}|\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=|document\.write\(/g)) {
        uses.push(`${path.replace(/^src\//, "")}: ${hit[1] ?? hit[0]}`);
      }
    }
    expect(uses.sort()).toEqual([
      "study/AnswerBody.tsx: lead",
      "study/AnswerBody.tsx: rest",
      "study/MermaidDiagram.tsx: now.svg",
      "study/reader/PageSheet.tsx: lead",
      "study/reader/PageSheet.tsx: rest",
    ]);
    for (const path of ["study/AnswerBody.tsx", "study/reader/PageSheet.tsx"]) {
      expect(readFileSync(`src/${path}`, "utf8"), path).toMatch(/splitAnswer\(/);
    }
  });

  it("draws diagrams with Mermaid in strict mode, set in the one place it is set up", () => {
    const code = readFileSync("src/study/MermaidDiagram.tsx", "utf8");
    expect(code.match(/mermaid\.initialize\(/g)).toHaveLength(1);
    expect(code).toMatch(/securityLevel:\s*"strict"/);
    expect(code).not.toMatch(/securityLevel:\s*"(loose|antiscript|sandbox)"/);
    // Mermaid 13 draws labels as SVG text only (its flowchart.htmlLabels option is gone), and strict mode cleans what it draws; nothing here swaps the cleaner or turns on maths.
    expect(code).not.toMatch(/dompurifyConfig|katex|legacyMathML|secure:\s*\[|trust/i);
  });

  it("feeds Mermaid only diagram text with no markup, handler, link or click in it", async () => {
    let drawn = 0;
    for (const book of BOOKS) {
      for (const [at, answer] of (await loadAnswers(book.slug)).entries()) {
        if (!answer.mmd) continue;
        drawn += 1;
        const where = `${book.slug} ${at + 1}`;
        expect(answer.mmd, where).not.toMatch(/<\s*\/?\s*[a-zA-Z!?]/);
        expect(answer.mmd, where).not.toMatch(/javascript:|data:text|\bon[a-z]+\s*=|^\s*click\s|\bhref\b|\$\$/im);
      }
    }
    expect(drawn).toBeGreaterThan(100);
  }, 60_000);
});
