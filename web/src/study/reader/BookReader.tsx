import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { bookPath, type Book } from "@/study/books";
import { Contents } from "./Contents";
import { motionAllowed, useTwoPage, useViewport } from "./hooks";
import { ChevronIcon, CloseIcon, ExpandIcon, ListIcon, SoundIcon } from "./icons";
import { estimatePages, stageLayout } from "./layout";
import { PageSheet } from "./PageSheet";
import { BookCover, OPEN_MS, PageTurn, TURN_MS } from "./PageTurn";
import { PREF_SIZES, PREF_SPACING, playPageSound, readPlace, readPrefs, savePlace, savePrefs } from "./saved";
import type { ReaderItem } from "./types";
import "@/styles/study-fonts.css";
import "@/styles/study-reader.css";
import "@/styles/study-reader-ui.css";

/** The faces the pages use, asked for up front so their arrival is measured (see the layout effect below). */
const READER_FACES = [
  "400 18px Inter",
  "500 18px Inter",
  "600 18px Inter",
  "700 34px Inter",
  '400 12px "JetBrains Mono"',
  '500 12px "JetBrains Mono"',
  '700 12px "JetBrains Mono"',
];

/** The page a turn carries away: what was open when it began. `left` is the first of its two pages; null is the cover opening. */
interface Source { item: ReaderItem; pageCount: number; pageStart: number }
interface Turn { id: number; dir: 1 | -1; from: (Source & { left: number }) | null }

/**
 * A book of study questions read like a book: one question at a time, laid out in pages that turn, with a contents list, text
 * settings and the place kept in the visitor's browser. Left and right arrows, Page Up and Down, Space, Home and End turn pages;
 * Escape leaves for the list at the question being read.
 */
export function BookReader({ book, items }: { book: Book; items: ReaderItem[] }) {
  const rootRef = useRef<HTMLElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const prefsRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<number | null>(null);

  const viewport = useViewport();
  const twoPage = useTwoPage();
  const layout = useMemo(() => stageLayout(viewport.width, viewport.height, twoPage), [viewport, twoPage]);
  const [initial] = useState(() => readPlace(book.slug, items.length));
  const [index, setIndex] = useState(initial.index);
  const [start, setStart] = useState(initial.start);
  const [pageCounts, setPageCounts] = useState<Record<number, number>>({});
  const [diagramsDrawn, setDiagramsDrawn] = useState(0);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [find, setFind] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefs, setPrefs] = useState(readPrefs);
  const [sound, setSound] = useState(false);
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement));
  // The book opens like a book: its cover swings open onto the first spread, then each page turns on a leaf (see PageTurn).
  const [turn, setTurn] = useState<Turn | null>(() => (motionAllowed(prefs.motion) ? { id: 1, dir: 1, from: null } : null));
  const turnId = useRef(1);

  const estimates = useMemo(() => items.map((item) => estimatePages(item.html, Boolean(item.mmd))), [items]);
  const item = items[index]!;
  const spread = twoPage ? 2 : 1;
  const pageCount = pageCounts[index] ?? estimates[index]!;
  const lastStart = pageCount <= spread ? 0 : Math.floor((pageCount - 1) / spread) * spread;
  const visibleStart = Math.min(lastStart, Math.max(0, Math.floor(start / spread) * spread));

  const { starts, totalPages } = useMemo(() => {
    const list: number[] = [];
    let total = 0;
    for (let i = 0; i < items.length; i += 1) {
      list.push(total);
      total += pageCounts[i] ?? estimates[i]!;
    }
    return { starts: list, totalPages: total };
  }, [items.length, pageCounts, estimates]);

  const globalPage = (starts[index] ?? 0) + visibleStart + 1;
  const percent = totalPages > 0 ? Math.round((globalPage / totalPages) * 100) : 0;
  const exitHref = `${bookPath(book.slug)}#q-${item.n}`;

  // How many pages the open question takes, measured from the laid-out columns, again when a diagram or the font arrives.
  useLayoutEffect(() => {
    const element = flowRef.current;
    if (!element) return;
    const measure = () => {
      const stride = layout.winW + layout.gap;
      const count = Math.max(1, Math.round((element.scrollWidth + layout.gap) / stride));
      setPageCounts((previous) => (previous[index] === count ? previous : { ...previous, [index]: count }));
    };
    measure();
    const frame = requestAnimationFrame(measure);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(element);
    }
    // The book's faces are asked for by the first text laid out, after the measure above, and a finished face changes the line breaks
    // without changing the element's size, so the observer never sees it: ask for them here and measure again as each one lands.
    const fonts = document.fonts;
    fonts?.addEventListener?.("loadingdone", measure);
    if (fonts?.load) void Promise.all(READER_FACES.map((face) => fonts.load(face))).then(measure).catch(() => undefined);
    if (fonts?.ready) void fonts.ready.then(measure).catch(() => undefined);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      fonts?.removeEventListener?.("loadingdone", measure);
    };
  }, [index, layout.winW, layout.winH, layout.gap, diagramsDrawn]);

  const turned = useCallback(() => {
    if (sound) playPageSound();
  }, [sound]);

  // Starts a leaf from what is open now, in the direction of the turn. The state then moves on to the new pages underneath it.
  const flip = useCallback((dir: 1 | -1) => {
    if (!motionAllowed(prefs.motion)) return;
    turnId.current += 1;
    setTurn({ id: turnId.current, dir, from: { item, pageCount, pageStart: starts[index] ?? 0, left: visibleStart } });
  }, [index, item, pageCount, prefs.motion, starts, visibleStart]);

  const goTo = useCallback((to: number, at = 0) => {
    const target = Math.max(0, Math.min(items.length - 1, to));
    if (target !== index) flip(target > index ? 1 : -1);
    setIndex(target);
    setStart(at);
    turned();
  }, [flip, index, items.length, turned]);

  const next = useCallback(() => {
    if (visibleStart < lastStart) {
      flip(1);
      setStart(visibleStart + spread);
      turned();
    } else if (index < items.length - 1) {
      goTo(index + 1);
    }
  }, [flip, goTo, index, items.length, lastStart, spread, turned, visibleStart]);

  const prev = useCallback(() => {
    if (visibleStart > 0) {
      flip(-1);
      setStart(Math.max(0, visibleStart - spread));
      turned();
    } else if (index > 0) {
      // A very large start is held to the previous question's last spread once its pages are measured.
      goTo(index - 1, Number.MAX_SAFE_INTEGER);
    }
  }, [flip, goTo, index, spread, turned, visibleStart]);

  const canPrev = index > 0 || visibleStart > 0;
  const canNext = index < items.length - 1 || visibleStart < lastStart;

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
    const timer = window.setTimeout(() => setTurn((now) => (now?.id === turn.id ? null : now)), (turn.from ? TURN_MS : OPEN_MS) + 80);
    return () => window.clearTimeout(timer);
  }, [turn]);

  useEffect(() => savePlace(book.slug, index, visibleStart), [book.slug, index, visibleStart]);
  useEffect(() => savePrefs(prefs), [prefs]);
  useEffect(() => {
    if (contentsOpen) findRef.current?.focus();
  }, [contentsOpen]);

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
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable));
      if (event.key === "Escape") {
        if (contentsOpen) setContentsOpen(false);
        else if (prefsOpen) setPrefsOpen(false);
        else if (!typing) window.location.assign(exitHref);
        else return;
        event.preventDefault();
        return;
      }
      if (typing || contentsOpen) return;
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
        goTo(items.length - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [contentsOpen, exitHref, goTo, items.length, next, prefsOpen, prev]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // The browser may refuse; the book still fills the window.
    }
  };

  const onDiagram = useCallback(() => setDiagramsDrawn((count) => count + 1), []);

  const rootStyle = {
    "--rdr-fs": `${PREF_SIZES[prefs.size]}px`,
    "--rdr-lh": PREF_SPACING[prefs.spacing],
    "--rdr-q": `${layout.question}px`,
    "--rdr-win-h": `${layout.winH}px`,
  } as CSSProperties;

  const sheet = (side: "left" | "right", column: number) => (
    <PageSheet
      side={side}
      item={item}
      bookTitle={book.title}
      column={column}
      pageCount={pageCount}
      pageStart={starts[index] ?? 0}
      layout={layout}
      flowRef={side === "left" ? flowRef : undefined}
      onDiagram={onDiagram}
    />
  );

  // What the turning leaf carries. The new pages are the ones the book shows underneath, so the back of a forward leaf is the new left
  // page and the back of a backward one the new right page; the front, and the page under the leaf, are the old ones.
  const now: Source = { item, pageCount, pageStart: starts[index] ?? 0 };
  const copy = (side: "left" | "right", column: number, page: Source) => (
    <PageSheet turning side={side} item={page.item} bookTitle={book.title} column={column} pageCount={page.pageCount} pageStart={page.pageStart} layout={layout} />
  );
  const leaf = (() => {
    if (!turn) return null;
    const old = turn.from;
    const cover = <BookCover slug={book.slug} title={book.title} count={items.length} />;
    if (twoPage) {
      if (turn.dir === 1) {
        return (
          <PageTurn key={turn.id} dir={1} twoPage open={!old} layout={layout}
            under={old ? copy("left", old.left, old) : <i className="rdr-board" />}
            front={old ? copy("right", old.left + 1, old) : cover}
            back={copy("left", visibleStart, now)} />
        );
      }
      if (!old) return null;
      return <PageTurn key={turn.id} dir={-1} twoPage layout={layout} under={copy("right", old.left + 1, old)} front={copy("left", old.left, old)} back={copy("right", visibleStart + 1, now)} />;
    }
    if (turn.dir === 1) return <PageTurn key={turn.id} dir={1} twoPage={false} open={!old} layout={layout} front={old ? copy("left", old.left, old) : cover} />;
    if (!old) return null;
    return <PageTurn key={turn.id} dir={-1} twoPage={false} layout={layout} under={copy("left", old.left, old)} front={copy("left", visibleStart, now)} />;
  })();

  return (
    <main ref={rootRef} className={`rdr${twoPage ? " rdr--two" : " rdr--one"}${turn ? " rdr--turning" : ""}${motionAllowed(prefs.motion) ? "" : " rdr--still"}`} aria-label={`${book.title} questions, as a book`} tabIndex={-1} style={rootStyle}>
      <header className="rdr-bar">
        <div className="rdr-bar__side">
          <a className="rdr-tool" href={exitHref} aria-label={`Exit to the ${book.title} list`}><CloseIcon /> <span>Exit</span></a>
          <button type="button" className="rdr-tool" aria-label="Contents" aria-expanded={contentsOpen} onClick={() => { setPrefsOpen(false); setContentsOpen((open) => !open); }}>
            <ListIcon /> <span>Contents</span>
          </button>
        </div>
        <p className="rdr-where"><span>{book.title}</span> / <b>{item.title}</b></p>
        <div className="rdr-bar__side rdr-bar__end">
          <span className="rdr-count rdr-wide">Question {item.n} of {items.length}</span>
          <span className="rdr-count rdr-wide">{percent}%</span>
          <span className="rdr-count rdr-narrow">{item.n} / {items.length}</span>
          <button type="button" className="rdr-icon" aria-pressed={sound} aria-label="Page sound" title={`Page sound ${sound ? "on" : "off"}`} onClick={() => setSound((on) => !on)}>
            <SoundIcon on={sound} />
          </button>
          <div className="rdr-prefs-wrap" ref={prefsRef}>
            <button type="button" className="rdr-icon" aria-expanded={prefsOpen} aria-label="Text settings" title="Text settings" onClick={() => { setContentsOpen(false); setPrefsOpen((open) => !open); }}>
              <span className="rdr-aa" aria-hidden="true">Aa</span>
            </button>
            {prefsOpen ? (
              <div className="rdr-prefs" role="group" aria-label="Text settings">
                <p>Text size</p>
                <div className="rdr-seg">
                  {(["small", "medium", "large"] as const).map((size) => (
                    <button key={size} type="button" aria-pressed={prefs.size === size} onClick={() => setPrefs((current) => ({ ...current, size }))}>
                      {size === "small" ? "Small" : size === "medium" ? "Medium" : "Large"}
                    </button>
                  ))}
                </div>
                <p>Line spacing</p>
                <div className="rdr-seg">
                  {(["compact", "relaxed"] as const).map((spacing) => (
                    <button key={spacing} type="button" aria-pressed={prefs.spacing === spacing} onClick={() => setPrefs((current) => ({ ...current, spacing }))}>
                      {spacing === "compact" ? "Compact" : "Relaxed"}
                    </button>
                  ))}
                </div>
                <p>Page turns and lines</p>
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

      {contentsOpen ? (
        <Contents
          title={book.title}
          items={items}
          current={index}
          starts={starts}
          query={find}
          onQuery={setFind}
          inputRef={findRef}
          onPick={(to) => { goTo(to); setContentsOpen(false); rootRef.current?.focus({ preventScroll: true }); }}
        />
      ) : null}

      <div
        className="rdr-desk"
        inert={contentsOpen ? true : undefined}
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
        {twoPage ? <button type="button" className="rdr-arrow" aria-label="Previous page" disabled={!canPrev} onClick={prev}><ChevronIcon dir="left" /></button> : null}
        <div className="rdr-stage" style={{ width: layout.stageW, height: layout.pageH }}>
          <i className="rdr-edge" aria-hidden="true" style={{ left: -2, top: 3, bottom: 3, zIndex: 0 }} />
          {Array.from({ length: 20 }, (_, k) => (
            <i key={k} className="rdr-edge" aria-hidden="true" style={{ right: -2 - 2 * k, top: 3 + k, bottom: 3 + k, zIndex: -k }} />
          ))}
          <i className="rdr-boards" aria-hidden="true" />
          {twoPage ? <i className="rdr-spine" aria-hidden="true" style={{ left: layout.pageW }} /> : null}
          {twoPage ? <i className="rdr-ribbon" aria-hidden="true" style={{ left: layout.pageW + 30 }} /> : null}
          {sheet("left", visibleStart)}
          {twoPage ? sheet("right", visibleStart + 1) : null}
          {leaf}
        </div>
        {twoPage ? <button type="button" className="rdr-arrow" aria-label="Next page" disabled={!canNext} onClick={next}><ChevronIcon dir="right" /></button> : null}
      </div>

      {!twoPage ? (
        <div className="rdr-pager">
          <button type="button" aria-label="Previous page" disabled={!canPrev} onClick={prev}><ChevronIcon dir="left" /></button>
          <span>{globalPage} / {totalPages}</span>
          <button type="button" aria-label="Next page" disabled={!canNext} onClick={next}><ChevronIcon dir="right" /></button>
        </div>
      ) : null}

      <div className="rdr-progress" role="progressbar" aria-label="Place in this book" aria-valuemin={0} aria-valuemax={totalPages} aria-valuenow={Math.max(0, globalPage - 1)}>
        <span style={{ width: `${totalPages > 0 ? (globalPage / totalPages) * 100 : 0}%` }} />
      </div>
    </main>
  );
}
