import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { BRAND } from "@/brand/brand";
import { AnswerBody } from "@/study/AnswerBody";
import { loadAnswers, type Answer } from "@/study/answers";
import { StudyLibrary } from "@/study/StudyLibrary";
import { LEVELS, STUDY_PATH, bookReaderPath, filterRows, filtersOfSearch, levelLabel, loadBook, wordsOf, type Level, type Row } from "@/study/books";
import type { Book } from "@/study/books";
import "@/styles/interview.css";
import "@/styles/interview-views.css";
import "@/styles/study.css";

/** How many questions are drawn at once: Kubernetes has 585, and a page of that many open-able rows is slow to start for no gain. */
const PAGE = 100;

/** The question an address names, such as #q-12, or nothing. */
function targetOf(hash: string): number {
  const match = /^#q-(\d{1,4})$/.exec(hash);
  return match ? Number(match[1]) : 0;
}

function Answer_({ book, row, answers, failed }: { book: Book; row: Row; answers: Answer[] | null; failed: boolean }) {
  const answer = answers?.[row.n - 1];
  return (
    <div className="qa-answer">
      {row.companies.length > 0 ? (
        <p className="study-asked">
          <span>Asked at</span>
          {row.companies.map((company) => <b key={company}>{company}</b>)}
          {row.more > 0 ? <span>and {row.more} more</span> : null}
        </p>
      ) : null}
      {answer ? <AnswerBody answer={answer} title={row.title} /> : <p className="study-noanswer" role={failed ? "alert" : "status"}>{failed ? "The answer could not be loaded." : "Loading the answer…"}</p>}
      <p className="study-readlink"><a href={bookReaderPath(book.slug, row.n)}>Read this question in the book <span aria-hidden="true">→</span></a></p>
    </div>
  );
}

/** One question: closed it costs a line; opened, it asks for the book's answers (once) and shows its own. */
function Question({ book, row, answers, failed, startOpen, want }: {
  book: Book;
  row: Row;
  answers: Answer[] | null;
  failed: boolean;
  startOpen: boolean;
  want: () => void;
}) {
  const [opened, setOpened] = useState(startOpen);
  useEffect(() => {
    if (startOpen) want();
  }, [startOpen, want]);
  const open = () => {
    setOpened(true);
    want();
  };
  return (
    <li>
      <details id={`q-${row.n}`} className="qa-item" open={startOpen ? true : undefined} onToggle={(event) => { if (event.currentTarget.open) open(); }}>
        <summary onClick={open}>
          <span><span className="study-n">{String(row.n).padStart(2, "0")}</span> {row.title}</span>
          {row.level ? <span className="qa-tag">{levelLabel(row.level)}</span> : null}
        </summary>
        {opened ? <Answer_ book={book} row={row} answers={answers} failed={failed} /> : null}
      </details>
    </li>
  );
}

/** One book of study questions, fetched when the page opens, with a filter by words and level. Answers are fetched when one is first opened. */
export function StudyTopicPage({ book }: { book: Book & { shelf: string } }) {
  const ids = useId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [answers, setAnswers] = useState<Answer[] | null>(null);
  const [answersFailed, setAnswersFailed] = useState(false);
  const asked = useRef(false);
  const [search, setSearch] = useState("");
  // The shelves page links here with ?company= and ?level= when a visitor filtered the books there.
  const [level, setLevel] = useState<Level | "all">(() => filtersOfSearch(window.location.search).level || "all");
  const [company, setCompany] = useState(() => filtersOfSearch(window.location.search).company);
  const [limit, setLimit] = useState(PAGE);
  const target = targetOf(window.location.hash);

  useEffect(() => {
    let current = true;
    loadBook(book.slug).then(
      (loaded) => current && setRows(loaded),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [book.slug]);

  const want = useCallback(() => {
    if (asked.current) return;
    asked.current = true;
    loadAnswers(book.slug).then(setAnswers, () => setAnswersFailed(true));
  }, [book.slug]);

  const words = useMemo(() => wordsOf(search), [search]);
  const found = useMemo(() => (rows ? filterRows(rows, level, words, company) : []), [rows, level, words, company]);
  const filtering = words.length > 0 || level !== "all" || company !== "";
  // A link to one question reaches it even when it is past the first page.
  const drawn = found.slice(0, Math.max(limit, found.findIndex((row) => row.n === target) + 1));

  useEffect(() => {
    if (!rows || !target) return;
    const found = document.getElementById(`q-${target}`);
    if (found && typeof found.scrollIntoView === "function") found.scrollIntoView({ block: "start" });
  }, [rows, target]);

  return (
    <main className="qa shell">
      <nav className="study-crumbs" aria-label="Breadcrumb">
        <a href={STUDY_PATH}>Interview Q&amp;A</a>
        <span aria-hidden="true">/</span>
        <span>{book.shelf}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{book.title}</span>
      </nav>

      <header className="qa-head">
        <h1>{book.title} interview questions</h1>
        <p className="qa-lede">
          {book.count} questions, each with an answer{rows ? `, and ${rows.filter((row) => row.companies.length > 0).length} of them with the companies they were asked at` : ""}. By {BRAND.owner}.
        </p>
        <p className="study-actions">
          <a className="study-button study-button--solid" href={bookReaderPath(book.slug)}>Read {book.title} as a book</a>
          <a className="qa-follow" href="#study-files">Your files for {book.title} <span aria-hidden="true">→</span></a>
        </p>
      </header>

      <div className="qa-filters">
        <div className="qa-field">
          <label htmlFor={`${ids}-search`}>Filter the questions</label>
          <input id={`${ids}-search`} type="search" value={search} onChange={(event) => { setSearch(event.target.value); setLimit(PAGE); }} autoComplete="off" spellCheck={false} placeholder="A word, or a company" />
        </div>
        <div className="qa-field">
          <label htmlFor={`${ids}-level`}>Level</label>
          <select id={`${ids}-level`} value={level} onChange={(event) => { setLevel(event.target.value as Level | "all"); setLimit(PAGE); }}>
            <option value="all">All levels</option>
            {LEVELS.map((one) => <option key={one} value={one}>{levelLabel(one)}</option>)}
          </select>
        </div>
        {company ? (
          <p className="study-company">
            <span>Asked at <b>{company}</b></span>
            <button type="button" onClick={() => setCompany("")} aria-label={`Remove the ${company} filter`}>Remove</button>
          </p>
        ) : null}
        <p role="status" className="qa-count">
          {failed ? "The questions could not be loaded." : !rows ? "Loading the questions…" : filtering ? (found.length === 0 ? "No question matches these filters." : `${found.length} of ${rows.length} questions`) : ""}
        </p>
        {filtering ? <button type="button" className="qa-clear" onClick={() => { setSearch(""); setLevel("all"); setCompany(""); }}>Clear filters</button> : null}
      </div>

      {rows ? (
        <section className="qa-topic" aria-label={`${book.title} questions`}>
          <ol className="qa-list">
            {drawn.map((row) => (
              <Question key={row.n} book={book} row={row} answers={answers} failed={answersFailed} startOpen={row.n === target} want={want} />
            ))}
          </ol>
          {drawn.length < found.length ? (
            <button type="button" className="study-button study-more" onClick={() => setLimit((n) => n + PAGE)}>Show {Math.min(PAGE, found.length - drawn.length)} more of {found.length - drawn.length}</button>
          ) : null}
        </section>
      ) : null}

      <StudyLibrary group={book.slug} />
      <p className="study-back"><a href={STUDY_PATH}>← All books</a></p>
    </main>
  );
}
