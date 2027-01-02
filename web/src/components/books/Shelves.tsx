import type { CSSProperties, ReactNode } from "react";
import { useSyncStatus } from "@/account/runner";
import { bookReadPath, type ShelfBook } from "@/content/bookshelf";
import { CATEGORY_TONE, type NoteEntry } from "@/content/notebook";
import { sizeLabel } from "@/study/files";

/** The tones the catalog's shelves come in (study-catalog.css). */
export type Tone = "green" | "cyan" | "amber";

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;
const when = (time: number) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The thickness of a book's spine in pixels: a bigger book is a thicker one, from a thin pamphlet to a thick volume. */
export function spineOf(size: number): number {
  return Math.round(Math.min(26, Math.max(10, 8 + Math.log2(Math.max(1, size / 1024)) * 1.6)));
}

function Cover({ series, badge, title, foot, spine, under, children }: {
  series: string;
  badge: string;
  title: string;
  foot: ReactNode;
  spine: number;
  under: ReactNode;
  children: (face: ReactNode, style: CSSProperties) => ReactNode;
}) {
  const face = (
    <>
      <span className="cat-pages" aria-hidden="true" />
      <span className="cat-cover">
        <span className="cat-series">{series}</span>
        <span className="bk-badge" aria-hidden="true">{badge}</span>
        <span className={`cat-book-title${title.length > 48 ? " bk-title--long" : ""}`}>{title}</span>
        <span className="cat-book-rule" aria-hidden="true" />
        <span className="cat-book-foot">
          <span className="cat-book-count">{foot}</span>
          <span className="cat-book-go" aria-hidden="true">→</span>
        </span>
      </span>
    </>
  );
  return (
    <li className="cat-slot">
      <div className="cat-stand">{children(face, { "--t": `${spine}px` } as CSSProperties)}</div>
      <span className="bk-under">{under}</span>
    </li>
  );
}

/**
 * A book on a shelf, drawn as the interview catalog's covers are. It is a link to the book's reader, the one the interview books open in.
 * For the editor (`onManage` given) the caption also says when a book is private and has a button that opens the book's details.
 */
export function BookCover({ book, shelf, onManage }: { book: ShelfBook; shelf: string; onManage?: () => void }) {
  const badge = book.kind === "pdf" ? "PDF" : "JPG";
  const by = book.author ? `, by ${book.author}` : "";
  const hidden = book.visibility === "private";
  const under = (
    <>
      <span className="bk-by">{book.author ?? "No author named"}</span>
      {onManage ? (
        <span className="bk-own">
          {hidden ? <span className="bk-private">Private</span> : null}
          <button type="button" className="bk-manage" onClick={onManage} aria-label={`Edit ${book.title}`}>Edit</button>
        </span>
      ) : null}
    </>
  );
  return (
    <Cover series={shelf} badge={badge} title={book.title} foot={<><b>{plural(book.pages, "page")}</b> {sizeLabel(book.bytes)}</>} spine={spineOf(book.bytes)} under={under}>
      {(face, style) => (
        <a
          className="cat-book"
          href={bookReadPath(book.id)}
          style={style}
          aria-label={`${book.title}${by}: ${book.kind === "pdf" ? `a PDF of ${plural(book.pages, "page")}` : "a picture"}, ${sizeLabel(book.bytes)}. Opens the book`}
        >
          {face}
        </a>
      )}
    </Cover>
  );
}

/** A note the visitor wrote, as a book on the notebook's shelf. It is a button: it opens the note here, and has no address. */
export function NoteCover({ note, onOpen }: { note: NoteEntry; onOpen: () => void }) {
  return (
    <Cover series="Notebook" badge="NOTE" title={note.title} foot={<><b>{note.category}</b> {when(note.updated)}</>} spine={spineOf(note.body.length)} under={note.tags.slice(0, 3).join(" · ") || "No tags"}>
      {(face, style) => (
        <button type="button" className={`cat-book bk-book bk-note bk-note--${CATEGORY_TONE[note.category]}`} style={style} aria-haspopup="dialog" aria-label={`${note.title}: a note, ${note.category}. Open the note`} onClick={onOpen}>
          {face}
        </button>
      )}
    </Cover>
  );
}

/** The first book on the notebook's shelf: the one that writes a new note. */
export function NewNoteCover({ onOpen }: { onOpen: () => void }) {
  const saved = useSyncStatus().phase === "synced";
  return (
    <Cover series="Notebook" badge="+" title="New note" foot={<b>Write one</b>} spine={12} under={saved ? "Kept here and in your account" : "Kept in this browser"}>
      {(face, style) => (
        <button type="button" className="cat-book bk-book bk-new" style={style} aria-haspopup="dialog" aria-label="New note. Write a note" onClick={onOpen}>
          {face}
        </button>
      )}
    </Cover>
  );
}

/** A shelf: its name and what is on it, and the books standing on a plank. */
/** `editing` gives each book a taller caption, for the editor's "Private" mark and Edit button. */
export function ShelfSection({ id, name, tone, meta, blurb, editing, children }: { id: string; name: string; tone: Tone; meta: string; blurb?: string; editing?: boolean; children: ReactNode }) {
  return (
    <section className="cat-shelf" data-tone={tone} aria-labelledby={id}>
      <div className="cat-shelf-head">
        <h2 id={id} className="cat-shelf-name">{name}</h2>
        <span className="cat-shelf-meta">{meta}</span>
      </div>
      {blurb ? <p className="cat-shelf-blurb">{blurb}</p> : null}
      <ul className={editing ? "cat-books bk-editing" : "cat-books"} aria-label={name}>{children}</ul>
    </section>
  );
}
