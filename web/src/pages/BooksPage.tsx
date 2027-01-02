import { useId, useState } from "react";
import { BookCover, NewNoteCover, NoteCover, ShelfSection, type Tone } from "@/components/books/Shelves";
import { NoteEditor, type Draft } from "@/components/notebook/NoteEditor";
import { BOOK_SHELVES, bookCount } from "@/content/bookshelf";
import { BOOKS_PATH } from "@/content/books";
import { NOTEBOOK_PATH, newId as newNoteId } from "@/content/notebook";
import { useNotebook } from "@/hooks/useNotebook";
import "@/styles/study-fonts.css";
import "@/styles/study-catalog.css";
import "@/styles/notebook.css";
import "@/styles/books.css";

const TONES: Tone[] = ["green", "cyan"];
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * Books (/books): the PDFs the owner reads from, each a book on a shelf drawn as the interview catalog's books are, and the
 * visitor's written notes on a shelf of their own. A book is a link to its PDF, which opens in a tab of its own (the
 * site's content security policy does not let a page draw a PDF inside itself). The notes are kept in this browser's storage,
 * and nothing is sent to the server. Each book is by the person named on its cover, and the page says so.
 */
export function BooksPage() {
  const ids = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const { notes, keep, status } = useNotebook();

  const newNote = () => setDraft({ id: newNoteId(), fresh: true, title: "", category: "Learning", tags: [], body: "" });

  return (
    <main data-path={BOOKS_PATH}>
      <div className="cat bk shell">
        <header className="cat-hero-wrap">
          <div className="cat-eyebrow">Books</div>
          <div className="cat-head-row"><h1>Books</h1></div>
          <div className="cat-hero">
            <div>
              <p className="cat-lede">PDFs to read and revise from, each on a shelf. Press a book to open it. Your own notes stand on the last shelf.</p>
              <p className="cat-plans">Every book is the work of the person named under it (a file that names no one says so); it is here to read, with their name on it.</p>
            </div>
            <dl className="cat-stats">
              <div><dt>books</dt><dd>{bookCount()}</dd></div>
              <div><dt>shelves</dt><dd>{BOOK_SHELVES.length + 1}</dd></div>
              <div><dt>notes</dt><dd>{notes.length}</dd></div>
            </dl>
          </div>
        </header>

        <p className="bk-status" role="status">{status}</p>

        <div className="cat-library">
          {BOOK_SHELVES.map((shelf, index) => (
            <ShelfSection key={shelf.name} id={`${ids}-shelf-${index}`} name={shelf.name} tone={TONES[index % TONES.length]!} meta={plural(shelf.books.length, "book")} blurb={shelf.blurb}>
              {shelf.books.map((book) => <BookCover key={book.id} book={book} shelf={shelf.name} />)}
            </ShelfSection>
          ))}

          <ShelfSection id={`${ids}-notebook`} name="Notebook" tone="amber" meta={plural(notes.length, "note")} blurb="Notes you write yourself, with a category and tags.">
            <NewNoteCover onOpen={newNote} />
            {notes.map((note) => <NoteCover key={note.id} note={note} onOpen={() => setDraft({ ...note, fresh: false })} />)}
          </ShelfSection>
          <p className="bk-more"><a href={NOTEBOOK_PATH}>Search, templates and backup for your notes →</a></p>
        </div>
      </div>

      {draft ? (
        <NoteEditor
          draft={draft}
          onClose={() => setDraft(null)}
          onSave={(note) => {
            if (keep(notes.some((have) => have.id === note.id) ? notes.map((have) => (have.id === note.id ? note : have)) : [note, ...notes])) setDraft(null);
          }}
          onDelete={(id) => {
            if (keep(notes.filter((have) => have.id !== id))) setDraft(null);
          }}
        />
      ) : null}
    </main>
  );
}
