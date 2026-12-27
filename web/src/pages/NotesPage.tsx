import { useId, useRef, useState, type ChangeEvent } from "react";
import { NoteCards } from "@/components/notes/NoteCards";
import { NoteFold } from "@/components/notes/NoteFold";
import { NotesShelf } from "@/components/notes/NotesShelf";
import { ViewSwitch, type View } from "@/components/interview/ViewSwitch";
import {
  MAX_FILE_BYTES,
  bookNames,
  getStorage,
  groupByBook,
  listNotes,
  loadFiles,
  matches,
  parseNotes,
  plural,
  saveFiles,
  shelfGroups,
  withFile,
  type NotesFile,
} from "@/content/notes";
import { MAX_PDF_BYTES, readPdfNotes } from "@/content/notesPdf";
import "@/styles/interview.css";
import "@/styles/interview-views.css";
import "@/styles/notes.css";

const MARKDOWN_SAMPLE = `# Linux

## What does a load average of 4 mean?
On average, four processes were running or waiting for a CPU over the interval.

## How do I list listening ports?
\`\`\`bash
ss -tlnp
\`\`\``;

const JSON_SAMPLE = `[
  { "book": "Linux", "question": "What is a socket?", "answer": "An endpoint for talking to another process." }
]`;

interface Read {
  name: string;
  file?: NotesFile;
  /** Why the file was not read, or what was left out of it. */
  note?: string;
}

const isPdf = (file: File) => /\.pdf$/i.test(file.name);

async function read(file: File): Promise<Read> {
  const pdf = isPdf(file);
  if (file.size > (pdf ? MAX_PDF_BYTES : MAX_FILE_BYTES)) return { name: file.name, note: `${file.name} is larger than ${pdf ? "10 MB" : "500 KB"}, so it was not added.` };
  let parsed;
  try {
    parsed = pdf ? await readPdfNotes(file.name, await file.arrayBuffer()) : parseNotes(file.name, await file.text());
  } catch {
    return { name: file.name, note: `${file.name} could not be read.` };
  }
  if (parsed.problem) return { name: file.name, note: `${file.name}: ${parsed.problem}` };
  const left = parsed.skipped > 0 ? ` ${plural(parsed.skipped, "entry", "entries")} without a question left out.` : "";
  const partial = parsed.warning ? ` ${parsed.warning}` : "";
  return { name: file.name, file: { name: file.name, notes: parsed.notes }, note: `Added ${plural(parsed.notes.length, "note")} from ${file.name}.${left}${partial}` };
}

/**
 * Interview notes the visitor brings: Markdown, text or JSON files, read here and kept in this browser's storage. The page
 * has no notes of its own and sends nothing to the server. It is laid out like /interview (counts, a view switch, a shelf
 * of books, a filter, then the books), and its books, questions and answers use that page's rules.
 */
export function NotesPage() {
  const ids = useId();
  const [files, setFiles] = useState<NotesFile[]>(() => loadFiles(getStorage()));
  const latest = useRef(files);
  const [messages, setMessages] = useState<string[]>([]);
  const [view, setView] = useState<View>("books");
  const [search, setSearch] = useState("");
  const [book, setBook] = useState("all");

  const keep = (next: NotesFile[]) => {
    latest.current = next;
    setFiles(next);
  };

  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const picked = Array.from(input.files ?? []);
    // Clearing it lets the same file be chosen again, to replace its notes after an edit.
    input.value = "";
    if (picked.length === 0) return;
    // Reading a PDF takes a moment, and the page says so instead of looking stuck.
    if (picked.some(isPdf)) setMessages(["Reading the PDF…"]);
    const reads = await Promise.all(picked.map(read));
    const added = reads.filter((one): one is Read & { file: NotesFile } => one.file !== undefined);
    const lines = reads.filter((one) => one.file === undefined).map((one) => one.note ?? "");
    if (added.length > 0) {
      const next = added.reduce((all, one) => withFile(all, one.file), latest.current);
      const saved = saveFiles(getStorage(), next);
      if (saved === "too-big") lines.unshift("Not added: the notes would go over what this browser keeps (about 2 MB). Remove a file first.");
      else {
        keep(next);
        lines.unshift(...added.map((one) => one.note ?? ""));
        if (saved === "refused") lines.push("This browser would not keep them, so they will be gone when you leave this page.");
      }
    }
    setMessages(lines);
  };

  const remove = (name: string) => {
    const next = latest.current.filter((one) => one.name !== name);
    saveFiles(getStorage(), next);
    keep(next);
    setMessages([`Removed ${name}.`]);
  };

  const listed = listNotes(files);
  const empty = listed.length === 0;
  const books = bookNames(listed);
  const chosen = books.includes(book) ? book : "all";
  const searching = search.trim().length > 0;
  const found = listed.filter(({ note }) => (chosen === "all" || note.book === chosen) && matches(note, search));
  const groups = groupByBook(found);
  const filtering = searching || chosen !== "all";
  const status = !filtering || found.length > 0 ? (filtering ? `${found.length} of ${plural(listed.length, "note")}` : "") : searching ? `No note has all of “${search.trim()}”${chosen !== "all" ? " in this book" : ""}.` : "No note in this book.";
  // A book keeps one address however the notes are filtered, so the shelf can always link to it.
  const sectionOf = (name: string) => `notes-book-${books.indexOf(name)}`;
  const shelf = shelfGroups(files).map((group) => ({ ...group, books: group.books.map((one) => ({ ...one, href: `#${sectionOf(one.name)}` })) }));

  return (
    <main className="qa shell">
      <header className="qa-head">
        <h1>Your interview notes</h1>
        <p className="qa-lede">Add your notes as files. They are read in this browser and kept in its storage, so nothing is sent to the server. Clearing this site’s data removes them.</p>
        <dl className="qa-stats">
          <div><dt>Notes</dt><dd>{listed.length}</dd></div>
          <div><dt>Books</dt><dd>{books.length}</dd></div>
          <div><dt>Files</dt><dd>{files.length}</dd></div>
        </dl>
      </header>

      <section className="notes-add" aria-labelledby={`${ids}-add`}>
        <h2 id={`${ids}-add`}>Add notes</h2>
        <div className="notes-pick">
          <label htmlFor={`${ids}-file`}>Notes files (.md, .txt, .json or .pdf; up to 500 KB each, a PDF up to 10 MB)</label>
          <input id={`${ids}-file`} type="file" multiple accept=".md,.markdown,.txt,.json,.pdf,text/markdown,text/plain,application/json,application/pdf" onChange={onPick} />
        </div>
        <div role="status" className="notes-status">
          {messages.map((line, index) => <p key={index}>{line}</p>)}
        </div>
        <details className="notes-format" open={files.length === 0 ? true : undefined}>
          <summary>How to write the notes</summary>
          <p>In a Markdown or text file, each ## heading is a question and the text under it is the answer. A # heading above names the book; without one the book is the file’s name. Code inside ``` fences is kept as written.</p>
          <pre className="notes-code"><code>{MARKDOWN_SAMPLE}</code></pre>
          <p>In a JSON file, give a list of objects with a question, an answer (text, or a list of paragraphs) and, if you like, a book.</p>
          <pre className="notes-code"><code>{JSON_SAMPLE}</code></pre>
          <p>In a PDF, a line that ends with a question mark is a question and the text under it, up to the next question, is the answer. A short line in larger type, such as a chapter title, names the book for the questions after it. A PDF made of scanned pictures has no text to read.</p>
        </details>
        {files.length > 0 ? (
          <ul className="notes-files" aria-label="Files added">
            {files.map((file) => (
              <li key={file.name}>
                <strong>{file.name}</strong>
                <span>{plural(file.notes.length, "note")}</span>
                <button type="button" className="notes-remove" aria-label={`Remove ${file.name}`} onClick={() => remove(file.name)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <ViewSwitch view={view} onChange={setView} />
      {view === "books" ? <NotesShelf groups={shelf} /> : null}

      <div className="qa-filters">
        <div className="qa-field">
          <label htmlFor={`${ids}-search`}>Filter the notes</label>
          <input id={`${ids}-search`} type="search" value={search} disabled={empty} onChange={(event) => setSearch(event.target.value)} autoComplete="off" spellCheck={false} />
        </div>
        <div className="qa-field">
          <label htmlFor={`${ids}-book`}>Book</label>
          <select id={`${ids}-book`} value={chosen} disabled={empty} onChange={(event) => setBook(event.target.value)}>
            <option value="all">All books</option>
            {books.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
        <p role="status" className="qa-count">{status}</p>
      </div>

      {empty ? <p className="notes-empty">Your notes are listed here once you add a file, {view === "books" ? "grouped by book" : view === "list" ? "in one list, each with its book" : "one card at a time"}.</p> : null}

      {view === "books" ? groups.map(({ book: name, listed: inBook }) => (
        <section key={name} id={sectionOf(name)} className="qa-topic" aria-labelledby={`${sectionOf(name)}-heading`}>
          <div className="qa-topic__head">
            <h2 id={`${sectionOf(name)}-heading`}>{name}</h2>
            <p>{filtering ? `${inBook.length} of ${listed.filter(({ note }) => note.book === name).length}` : plural(inBook.length, "note")}</p>
          </div>
          <ul className="qa-list">
            {inBook.map(({ note, key }) => <NoteFold key={key} note={note} open={searching ? true : undefined} />)}
          </ul>
        </section>
      )) : null}

      {view === "list" && found.length > 0 ? (
        <section className="qa-topic" aria-label="All notes">
          <ul className="qa-list">
            {found.map(({ note, key }) => <NoteFold key={key} note={note} book={note.book} open={searching ? true : undefined} />)}
          </ul>
        </section>
      ) : null}

      {view === "cards" ? <NoteCards key={`${search}|${chosen}`} notes={found} /> : null}
    </main>
  );
}
