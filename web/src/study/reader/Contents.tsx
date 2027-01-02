import { useMemo, type RefObject } from "react";
import type { ReaderItem } from "./types";

/** The list of every question in the book, with a find box; choosing one opens the book there. */
export function Contents({ title, items, current, starts, query, onQuery, onPick, inputRef }: {
  title: string;
  items: ReaderItem[];
  current: number;
  /** The page each question starts on, from 0. */
  starts: number[];
  query: string;
  onQuery: (query: string) => void;
  onPick: (index: number) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const found = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.map((item, index) => ({ item, index })).filter(({ item }) => !needle || item.title.toLowerCase().includes(needle));
  }, [items, query]);

  return (
    <nav className="rdr-contents" aria-label="Contents">
      <p className="rdr-eyebrow">{title} · {items.length} questions</p>
      <h2>Contents</h2>
      <label htmlFor="rdr-find">Find a question in {title}</label>
      <input ref={inputRef} id="rdr-find" type="search" placeholder="Search the questions" autoComplete="off" value={query} onChange={(event) => onQuery(event.target.value)} />
      <ol>
        {found.map(({ item, index }) => (
          <li key={item.n}>
            <button type="button" aria-current={index === current ? "page" : undefined} onClick={() => onPick(index)}>
              <span className="rdr-contents__n">{String(index + 1).padStart(2, "0")}</span>
              <span className="rdr-contents__title">{item.title}</span>
              <span className="rdr-contents__page">p. {(starts[index] ?? 0) + 1}</span>
            </button>
          </li>
        ))}
      </ol>
      {found.length === 0 ? <p className="rdr-contents__none">No question matches “{query.trim()}”.</p> : null}
    </nav>
  );
}
