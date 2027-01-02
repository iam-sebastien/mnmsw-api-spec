import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BOOKS_PATH } from "@/content/books";
import type { ShelfBook } from "@/content/bookshelf";
import { sizeLabel } from "@/study/files";
import { motionAllowed, useTwoPage, useViewport } from "./hooks";
import { ChevronIcon, CloseIcon, ExpandIcon, FileIcon, SoundIcon, TurnIcon } from "./icons";
import { pageLayout } from "./layout";
import type { PageSource } from "./pageSource";
import { OPEN_MS, PageTurn, TURN_MS } from "./PageTurn";
import { drawSize, PictureSheet } from "./PictureSheet";
import { playPageSound, readPage, readPrefs, savePage, savePrefs } from "./saved";
import "@/styles/study-fonts.css";
import "@/styles/study-reader.css";
import "@/styles/study-reader-ui.css";

/** The leaf a turn carries: the spread that was open, by its first page (from 0); null is the cover opening. */
interface Turn { id: number; dir: 1 | -1; from: number | null }

/** A book's front cover, as its shelf shows it (the shelf, the title, the author, the size), on the leaf that opens first. */
function ShelfCover({ series, book }: { series: string; book: ShelfBook }) {
  return (
    <div className="rdr-cover">
      <span className="rdr-cover__series">{series}</span>
      <span className="rdr-cover__title">{book.title}</span>
      <span className="rdr-cover__rule" />
      {book.author ? <span className="rdr-cover__count">{book.author}</span> : null}
      <span className="rdr-cover__count">{book.pages.toLocaleString("en-US")} {book.pages === 1 ? "page" : "pages"} · {sizeLabel(book.bytes)}</span>
    </div>
  );
}

/**
 * A book of pictured pages (a PDF or a cheatsheet from the Books page) read the way the interview books are: the cover opens, the
 * pages turn on a leaf, and the place is kept in the visitor's browser. Left and right arrows, Page Up and Down, Space, Home and End
 * turn pages; Escape leaves for the shelf. Two pages open side by side on a wide screen when the pages are portrait; slides (landscape
 * pages) and a picture are read one page at a time.
 */
export function PagesReader({ book, shelf, source }: { book: ShelfBook; shelf: string; source: PageSource }) {
  const rootRef = useRef<HTMLElement>(null);
  const prefsRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<number | null>(null);

  const viewport = useViewport();
  const wide = useTwoPage();
  const { pages, ratio } = source;
  const twoPage = wide && pages > 1 && ratio < 1.15;
  const layout = useMemo(() => pageLayout(viewport.width, viewport.height, twoPage, ratio, wide), [viewport, twoPage, ratio, wide]);
  const spread = twoPage ? 2 : 1;
  const lastStart = pages <= spread ? 0 : Math.floor((pages - 1) / spread) * spread;

  const [start, setStart] = useState(() => readPage(book.id, pages));
  const visibleStart = Math.min(lastStart, Math.floor(start / spread) * spread);
  const [prefs, setPrefs] = useState(readPrefs);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [sound, setSound] = useState(false);
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  // The book opens like a book: its cover swings open onto the first spread, then each page turns on a leaf (see PageTurn).
  const [turn, setTurn] = useState<Turn | null>(() => (motionAllowed(prefs.motion) ? { id: 1, dir: 1, from: null } : null));
  const turnId = useRef(1);

  const lastShown = Math.min(pages, visibleStart + spread);
  const percent = Math.round((lastShown / pages) * 100);
  const canPrev = visibleStart > 0;
  const canNext = visibleStart < lastStart;
  const where = twoPage && lastShown > visibleStart + 1 ? `Pages ${visibleStart + 1}–${lastShown} of ${pages}` : `Page ${visibleStart + 1} of ${pages}`;

  const flip = useCallback((dir: 1 | -1) => {
    if (!motionAllowed(prefs.motion)) return;
    turnId.current += 1;
    setTurn({ id: turnId.current, dir, from: visibleStart });
  }, [prefs.motion, visibleStart]);

  const goTo = useCallback((to: number) => {
    const target = Math.max(0, Math.min(lastStart, Math.floor(to / spread) * spread));
    if (target === visibleStart) return;
    flip(target > visibleStart ? 1 : -1);
    setStart(target);
    if (sound) playPageSound();
  }, [flip, lastStart, sound, spread, visibleStart]);

  const next = useCallback(() => goTo(visibleStart + spread), [goTo, spread, visibleStart]);
  const prev = useCallback(() => goTo(visibleStart - spread), [goTo, spread, visibleStart]);

  // The book is the whole window: the page behind it does not scroll.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previous;
      document.documentElement.style.overflow = "";
    };
  }, []);

  // The leaf is taken away a moment after it lands; a newer turn has its own timer.
  useEffect(() => {
    if (!turn) return;
    const timer = window.setTimeout(() => setTurn((now) => (now?.id === turn.id ? null : now)), (turn.from !== null ? TURN_MS : OPEN_MS) + 80);
    return () => window.clearTimeout(timer);
  }, [turn]);

  useEffect(() => savePage(book.id, visibleStart), [book.id, visibleStart]);
  useEffect(() => savePrefs(prefs), [prefs]);

  // The pages either side of the spread are drawn ahead of the turn, so the next page is there when the leaf lands.
  useEffect(() => {
    const { width, height } = drawSize(layout.pageW, ratio);
    const ahead = [...Array.from({ length: spread }, (_, k) => visibleStart + spread + k + 1), ...Array.from({ length: spread }, (_, k) => visibleStart - spread + k + 1)];
    for (const number of ahead) {
      if (number >= 1 && number <= pages) source.render(number, width, height).catch(() => undefined);
    }
  }, [layout.pageW, pages, ratio, source, spread, visibleStart]);

  useEffect(() => {
    if (!prefsOpen) return;
    const dismiss = (event: MouseEvent) => {
      if (!prefsRef.current?.contains(event.target as Node)) setPrefsOpen(false);
    };
    document.addEventListener("mousedown", dismiss);
    return () => document.removeEventListener("mousedown", dismiss);
  }, [prefsOpen]);

  useEffect(() => {
    const change = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (prefsOpen) setPrefsOpen(false);
        else window.location.assign(BOOKS_PATH);
        return;
      }
      if (event.key === "ArrowRight" || event.key === "PageDown" || (event.key === " " && !event.shiftKey)) {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft" || event.key === "PageUp" || (event.key === " " && event.shiftKey)) {
        event.preventDefault();
        prev();
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(pages);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, next, pages, prefsOpen, prev]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // The browser may refuse; the book still fills the window.
    }
  };

  // A page of the spread that starts at `at` (counted from 0): its number is counted from 1.
  const sheet = (side: "left" | "right", at: number, turning = false) => {
    const number = at + (side === "right" ? 2 : 1);
    return (
      <PictureSheet
        turning={turning}
        side={side}
        number={number}
        pages={pages}
        label={`${book.title}, page ${number} of ${pages}`}
        source={source}
        layout={layout}
      />
    );
  };

  // What the turning leaf carries. The new pages are the ones the book shows underneath, so the back of a forward leaf is the new left
  // page and the back of a backward one the new right page; the front, and the page under the leaf, are the old ones.
  const leaf = (() => {
    if (!turn) return null;
    const old = turn.from;
    if (twoPage) {
      if (turn.dir === 1) {
        return (
          <PageTurn key={turn.id} dir={1} twoPage open={old === null} layout={layout}
            under={old !== null ? sheet("left", old, true) : <i className="rdr-board" />}
            front={old !== null ? sheet("right", old, true) : <ShelfCover series={shelf} book={book} />}
            back={sheet("left", visibleStart, true)} />
        );
      }
      if (old === null) return null;
      return <PageTurn key={turn.id} dir={-1} twoPage layout={layout} under={sheet("right", old, true)} front={sheet("left", old, true)} back={sheet("right", visibleStart, true)} />;
    }
    if (turn.dir === 1) return <PageTurn key={turn.id} dir={1} twoPage={false} open={old === null} layout={layout} front={old !== null ? sheet("left", old, true) : <ShelfCover series={shelf} book={book} />} />;
    if (old === null) return null;
    return <PageTurn key={turn.id} dir={-1} twoPage={false} layout={layout} under={sheet("left", old, true)} front={sheet("left", visibleStart, true)} />;
  })();

  return (
    <main ref={rootRef} className={`rdr${twoPage ? " rdr--two" : " rdr--one"}${turn ? " rdr--turning" : ""}${motionAllowed(prefs.motion) ? "" : " rdr--still"}`} aria-label={`${book.title}, as a book`} tabIndex={-1}>
      <header className="rdr-bar">
        <div className="rdr-bar__side">
          <a className="rdr-tool" href={BOOKS_PATH} aria-label="Exit to the Books shelves"><CloseIcon /> <span>Exit</span></a>
          <a className="rdr-tool" href={book.file} target="_blank" rel="noopener" aria-label={`Open the ${book.kind === "pdf" ? "PDF" : "picture"} itself in a new tab`}><FileIcon /> <span>{book.kind === "pdf" ? "PDF" : "Picture"}</span></a>
        </div>
        <p className="rdr-where"><span>{shelf}</span> / <b>{book.title}</b></p>
        <div className="rdr-bar__side rdr-bar__end">
          <span className="rdr-count rdr-wide">{where}</span>
          <span className="rdr-count rdr-wide">{percent}%</span>
          <span className="rdr-count rdr-narrow">{visibleStart + 1} / {pages}</span>
          <button type="button" className="rdr-icon" aria-pressed={sound} aria-label="Page sound" title={`Page sound ${sound ? "on" : "off"}`} onClick={() => setSound((on) => !on)}>
            <SoundIcon on={sound} />
          </button>
          <div className="rdr-prefs-wrap" ref={prefsRef}>
            <button type="button" className="rdr-icon" aria-expanded={prefsOpen} aria-label="Page turns" title="Page turns" onClick={() => setPrefsOpen((open) => !open)}>
              <TurnIcon />
            </button>
            {prefsOpen ? (
              <div className="rdr-prefs" role="group" aria-label="Page turns">
                <p>Page turns</p>
                <div className="rdr-seg">
                  {(["animated", "still"] as const).map((motion) => (
                    <button key={motion} type="button" aria-pressed={prefs.motion === motion} onClick={() => setPrefs((current) => ({ ...current, motion }))}>
                      {motion === "animated" ? "Moving" : "Still"}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <button type="button" className="rdr-icon rdr-wide" aria-pressed={fullscreen} aria-label="Full screen" title={fullscreen ? "Leave full screen" : "Full screen"} onClick={toggleFullscreen}>
            <ExpandIcon on={fullscreen} />
          </button>
        </div>
      </header>

      <div
        className="rdr-desk"
        onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return;
          const distance = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
          touchStart.current = null;
          if (Math.abs(distance) < 60) return;
          if (distance < 0) next();
          else prev();
        }}
      >
        {wide ? <button type="button" className="rdr-arrow" aria-label="Previous page" disabled={!canPrev} onClick={prev}><ChevronIcon dir="left" /></button> : null}
        <div className="rdr-stage" style={{ width: layout.stageW, height: layout.pageH }}>
          <i className="rdr-edge" aria-hidden="true" style={{ left: -2, top: 3, bottom: 3, zIndex: 0 }} />
          {Array.from({ length: Math.min(20, Math.ceil(pages / 2)) }, (_, k) => (
            <i key={k} className="rdr-edge" aria-hidden="true" style={{ right: -2 - 2 * k, top: 3 + k, bottom: 3 + k, zIndex: -k }} />
          ))}
          <i className="rdr-boards" aria-hidden="true" />
          {twoPage ? <i className="rdr-spine" aria-hidden="true" style={{ left: layout.pageW }} /> : null}
          {twoPage ? <i className="rdr-ribbon" aria-hidden="true" style={{ left: layout.pageW + 30 }} /> : null}
          {sheet("left", visibleStart)}
          {twoPage ? sheet("right", visibleStart) : null}
          {leaf}
        </div>
        {wide ? <button type="button" className="rdr-arrow" aria-label="Next page" disabled={!canNext} onClick={next}><ChevronIcon dir="right" /></button> : null}
      </div>

      {!wide ? (
        <div className="rdr-pager">
          <button type="button" aria-label="Previous page" disabled={!canPrev} onClick={prev}><ChevronIcon dir="left" /></button>
          <span>{visibleStart + 1} / {pages}</span>
          <button type="button" aria-label="Next page" disabled={!canNext} onClick={next}><ChevronIcon dir="right" /></button>
        </div>
      ) : null}

      <div className="rdr-progress" role="progressbar" aria-label="Place in this book" aria-valuemin={0} aria-valuemax={pages} aria-valuenow={lastShown}>
        <span style={{ width: `${(lastShown / pages) * 100}%` }} />
      </div>
    </main>
  );
}
