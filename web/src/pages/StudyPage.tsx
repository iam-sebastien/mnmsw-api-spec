import { useEffect, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import { BRAND } from "@/brand/brand";
import { Dropdown, type DropdownOption } from "@/study/Dropdown";
import { StudyLibrary } from "@/study/StudyLibrary";
import { BOOK_ICONS } from "@/study/icons";
import {
  COMPANIES,
  LEVELS,
  SHELVES,
  STUDY_PATH,
  TOTALS,
  bookPath,
  bookReaderPath,
  filtersOfSearch,
  levelLabel,
  loadAllBooks,
  matchCounts,
  searchOfFilters,
  spineOf,
  type Book,
  type Level,
  type Shelf as ShelfData,
} from "@/study/books";
import "@/styles/interview.css";
import "@/styles/study-fonts.css";
import "@/styles/study-catalog.css";
import "@/styles/study.css";

const fmt = (n: number) => n.toLocaleString("en-US");

const COMPANY_OPTIONS: DropdownOption[] = [{ value: "", label: "All companies" }, ...COMPANIES.map((one) => ({ value: one.name, label: one.name, count: one.count }))];
const LEVEL_OPTIONS: DropdownOption[] = [{ value: "", label: "All levels" }, ...LEVELS.map((level) => ({ value: level, label: levelLabel(level) }))];

type Filters = { company: string; level: Level | "" };

/** One book standing on its shelf: the cover opens the book to read, the link under it lists its questions (with the filters, if any). */
function Cover({ book, shown, filters }: { book: Book; shown: number | null; filters: Filters }) {
  const count = shown ?? book.count;
  const query = searchOfFilters(filters);
  return (
    <li className="cat-slot">
      <div className="cat-stand">
        <a
          className="cat-book"
          aria-label={shown === null ? `${book.title}: ${fmt(book.count)} questions. Open the book` : `${book.title}: ${fmt(shown)} of ${fmt(book.count)} questions match. Open the whole book`}
          style={{ "--t": `${spineOf(book.count)}px` } as CSSProperties}
          href={bookReaderPath(book.slug)}
        >
          <span className="cat-pages" aria-hidden="true" />
          <span className="cat-cover">
            <span className="cat-series">Interview Q&amp;A</span>
            <span className="cat-book-icon" aria-hidden="true">
              <img src={BOOK_ICONS[book.slug]} alt="" width={26} height={26} />
            </span>
            <span className="cat-book-title">{book.title}</span>
            <span className="cat-book-rule" aria-hidden="true" />
            <span className="cat-book-foot">
              <span className="cat-book-count"><b>{fmt(count)}</b> {count === 1 ? "question" : "questions"}</span>
              <span className="cat-book-go" aria-hidden="true">→</span>
            </span>
          </span>
        </a>
      </div>
      <a className="cat-browse" aria-label={`Browse ${book.title} questions as a list`} href={`${bookPath(book.slug)}${query}`}>
        Browse questions
      </a>
    </li>
  );
}

function Shelf({ shelf, index, counts, filters }: { shelf: ShelfData; index: number; counts: Record<string, number> | null; filters: Filters }) {
  const books = counts ? shelf.books.filter((book) => (counts[book.slug] ?? 0) > 0) : shelf.books;
  if (books.length === 0) return null;
  const questions = books.reduce((sum, book) => sum + (counts ? (counts[book.slug] ?? 0) : book.count), 0);
  return (
    <section className="cat-shelf" data-tone={shelf.tone} aria-labelledby={`study-shelf-${index}`}>
      <div className="cat-shelf-head">
        <h2 id={`study-shelf-${index}`} className="cat-shelf-name">{shelf.name}</h2>
        <span className="cat-shelf-meta">{books.length} {books.length === 1 ? "book" : "books"} · {fmt(questions)} {questions === 1 ? "question" : "questions"}</span>
      </div>
      <p className="cat-shelf-blurb">{shelf.blurb}</p>
      <ul className="cat-books">
        {books.map((book) => <Cover key={book.slug} book={book} shown={counts ? (counts[book.slug] ?? 0) : null} filters={filters} />)}
      </ul>
    </section>
  );
}

/**
 * The study questions (/study): a hero with the company and level filters and the totals, then sixteen books on three shelves, and the
 * visitor's own study files under them. The books' rows are not loaded to draw the shelves, only their names and counts; choosing a
 * company or a level loads them once, to count how many questions in each book match.
 */
export function StudyPage() {
  const [filters, setFilters] = useState<Filters>(() => filtersOfSearch(window.location.search));
  // What the last count was for, so a count made for other filters is never shown; counts of null means it could not be made.
  const [loaded, setLoaded] = useState<{ key: string; counts: Record<string, number> | null } | null>(null);
  const filtering = Boolean(filters.company || filters.level);
  const key = `${filters.company}\n${filters.level}`;

  useEffect(() => {
    const sync = () => setFilters(filtersOfSearch(window.location.search));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useEffect(() => {
    if (!filtering) return;
    let current = true;
    loadAllBooks().then(
      (all) => current && setLoaded({ key, counts: matchCounts(all, { company: filters.company, level: filters.level }) }),
      () => current && setLoaded({ key, counts: null }),
    );
    return () => {
      current = false;
    };
  }, [filtering, key, filters.company, filters.level]);

  const settled = filtering && loaded?.key === key ? loaded : null;
  const counts = settled?.counts ?? null;
  const failed = settled !== null && settled.counts === null;

  const apply = (next: Partial<Filters>) => {
    const merged = { ...filters, ...next };
    window.history.pushState(null, "", `${STUDY_PATH}${searchOfFilters(merged)}`);
    setFilters(merged);
  };

  const clear = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    apply({ company: "", level: "" });
  };

  const summary = [filters.company, filters.level ? levelLabel(filters.level) : ""].filter(Boolean).join(" · ");
  const matched = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : 0;
  const matchedBooks = counts ? Object.values(counts).filter((n) => n > 0).length : 0;

  return (
    <main data-path={STUDY_PATH}>
      <div className="cat shell">
        <header className="cat-hero-wrap">
          <div className="cat-eyebrow">Interview Q&amp;A</div>
          <div className="cat-head-row">
            <h1>DevOps &amp; Cloud Interview Questions</h1>
            <div className="cat-filters">
              <Dropdown label="Company" options={COMPANY_OPTIONS} value={filters.company} searchable onPick={(company) => apply({ company })} />
              <Dropdown label="Level" options={LEVEL_OPTIONS} value={filters.level} onPick={(level) => apply({ level: level as Level | "" })} />
            </div>
          </div>
          <div className="cat-hero">
            <div>
              <p className="cat-lede">
                {fmt(TOTALS.questions)} questions in {TOTALS.books} books, each with an answer. {fmt(TOTALS.diagrams)} answers have a diagram, and {fmt(TOTALS.tagged)} name the
                companies they were asked at, {TOTALS.companies} in all.
              </p>
              <p className="cat-plans">Every answer and diagram is open to read, with no sign-in. Your place in a book and your own study files stay in this browser.</p>
              <p className="cat-by">By {BRAND.owner}</p>
            </div>
            <dl className="cat-stats">
              <div><dt>questions</dt><dd>{fmt(TOTALS.questions)}</dd></div>
              <div><dt>topics</dt><dd>{TOTALS.books}</dd></div>
              <div><dt>diagrams</dt><dd>{fmt(TOTALS.diagrams)}</dd></div>
            </dl>
          </div>
        </header>

        {filtering ? (
          <div className="cat-results">
            <h2>{summary}</h2>
            <span className="cat-count" role="status">
              {failed ? "The questions could not be counted." : !counts ? "Counting the questions…" : `${fmt(matched)} ${matched === 1 ? "question" : "questions"} in ${matchedBooks} ${matchedBooks === 1 ? "book" : "books"}`}
            </span>
            <a className="cat-clear" href={STUDY_PATH} onClick={clear}>Clear filters</a>
          </div>
        ) : null}

        <div className="cat-library">
          {filtering && counts && matched === 0 ? <p className="cat-none">No question has both of these. Clear the filters to see the shelves again.</p> : null}
          {filtering && !counts ? null : SHELVES.map((shelf, index) => <Shelf key={shelf.name} shelf={shelf} index={index} counts={counts} filters={filters} />)}
        </div>
      </div>

      <div className="qa shell">
        <StudyLibrary />
      </div>
    </main>
  );
}
