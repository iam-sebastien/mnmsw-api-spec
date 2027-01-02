import { useId, useState } from "react";
import { SignInWall } from "@/components/account/SignInWall";
import { BookForm, type BookFormMode } from "@/components/books/BookForm";
import { BookCover, NewNoteCover, NoteCover, ShelfSection, type Tone } from "@/components/books/Shelves";
import { NoteEditor, type Draft } from "@/components/notebook/NoteEditor";
import { BOOKS_PATH } from "@/content/books";
import { NOTEBOOK_PATH, newId as newNoteId } from "@/content/notebook";
import { useNotebook } from "@/hooks/useNotebook";
import { useLibrary } from "@/library/useLibrary";
import { countBooks } from "@/library/types";
import "@/styles/study-fonts.css";
import "@/styles/study-catalog.css";
import "@/styles/notebook.css";
import "@/styles/books.css";

const TONES: Tone[] = ["green", "cyan"];
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * Books (/books): the library's books, each on a shelf drawn as the interview catalog's books are, and the visitor's written notes
 * on a shelf of their own. The shelves come from the library service (/api/library): a visitor sees the public books, and the
 * owner, signed in, sees every book and can add, change and delete them here. A book opens in the site's own reader.
 * The notes are kept in this browser's storage, and are sent to the server only for a visitor who has signed in to an account
 * (account/; the notebook and progress pages say so). Each book is by the person named on its cover,
 * and the page says so.
 */
export function BooksPage() {
  const ids = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [form, setForm] = useState<BookFormMode | null>(null);
  const { notes, keep, status } = useNotebook();
  const library = useLibrary();
  const view = library.state.phase === "ready" ? library.state.view : null;
  const editor = view?.editor === true;

  // Only a signed-in account reads the library. The route is walled already (App.tsx); this is for a sign-in that ends while the page is open.
  if (library.state.phase === "signed-out") return <SignInWall section="books" access="sign-in" note="Your sign-in has ended. Sign in again to go on reading." />;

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
              <div><dt>books</dt><dd>{view ? countBooks(view) : "–"}</dd></div>
              <div><dt>shelves</dt><dd>{view ? view.shelves.length + 1 : "–"}</dd></div>
              <div><dt>notes</dt><dd>{notes.length}</dd></div>
            </dl>
          </div>
        </header>

        <p className="bk-status" role="status">{status}</p>

        {editor ? (
          <div className="bk-bar">
            <button type="button" className="study-button study-button--solid" onClick={() => setForm({ kind: "add" })}>Add a book</button>
            <span>Signed in as the owner: you see every book, private ones too.</span>
            <button type="button" className="study-button" onClick={library.signOut}>Sign out</button>
          </div>
        ) : null}

        <div className="cat-library">
          {library.state.phase === "loading" ? <p className="bk-status" role="status">Loading the shelves…</p> : null}
          {library.state.phase === "unavailable" ? (
            <p className="bk-status" role="alert">
              {library.state.message}{" "}
              <button type="button" className="study-button" onClick={() => void library.reload()}>Try again</button>
            </p>
          ) : null}
          {view && view.shelves.length === 0 ? <p className="bk-status">No books are on the shelves yet.</p> : null}
          {view?.shelves.map((shelf, index) => (
            <ShelfSection key={shelf.name} id={`${ids}-shelf-${index}`} name={shelf.name} tone={TONES[index % TONES.length]!} meta={plural(shelf.books.length, "book")} blurb={shelf.blurb} editing={editor}>
              {shelf.books.map((book) => (
                <BookCover key={book.id} book={book} shelf={shelf.name} onManage={editor ? () => setForm({ kind: "edit", book, shelf: shelf.name }) : undefined} />
              ))}
            </ShelfSection>
          ))}

          <ShelfSection id={`${ids}-notebook`} name="Notebook" tone="amber" meta={plural(notes.length, "note")} blurb="Notes you write yourself, with a category and tags.">
            <NewNoteCover onOpen={newNote} />
            {notes.map((note) => <NoteCover key={note.id} note={note} onOpen={() => setDraft({ ...note, fresh: false })} />)}
          </ShelfSection>
          <p className="bk-more"><a href={NOTEBOOK_PATH}>Search, templates and backup for your notes →</a></p>
        </div>
      </div>

      {form && view ? (
        <BookForm mode={form} shelves={view.shelves.map((shelf) => shelf.name)} token={library.token} onChanged={() => void library.reload()} onClose={() => setForm(null)} />
      ) : null}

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
