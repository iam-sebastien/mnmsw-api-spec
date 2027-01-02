import { useEffect, useState } from "react";
import { SIGN_IN_PATH, accountHref } from "@/account/links";
import { BOOKS_PATH } from "@/content/books";
import { useLibrary } from "@/library/useLibrary";
import { findBook } from "@/library/types";
import { PagesReader } from "@/study/reader/PagesReader";
import { openImage, type PageSource } from "@/study/reader/pageSource";
import "@/styles/study-reader-ui.css";

/**
 * A book from the Books page (/books/<id>), loaded as a page of its own the way an interview book's reader is (no site header or
 * footer, the book fills the window). The book is looked up in the live library: a signed-in account finds the public books, and the
 * owner every book. The library gives a file only to a signed-in account, so the token goes on the file request, on every piece the
 * reader asks for (which also means there is no plain link to a file: a link cannot carry it). A PDF is opened with pdf.js, which is
 * fetched with this page and not before; a picture is drawn from the same request.
 */
export default function BooksReaderPage({ id }: { id: string }) {
  const library = useLibrary();
  const view = library.state.phase === "ready" ? library.state.view : null;
  const found = view ? findBook(view, id) : undefined;
  const bookId = found?.book.id;
  const [loaded, setLoaded] = useState<{ id: string; source?: PageSource; failed?: boolean }>({ id: "" });
  const { token } = library;

  useEffect(() => {
    const entry = found?.book;
    if (!entry || entry.id !== bookId) return;
    let live = true;
    let opened: PageSource | undefined;
    void (async () => {
      try {
        const bearer = await token();
        if (!bearer) throw new Error("A book opens only with a sign-in.");
        const headers = { Authorization: `Bearer ${bearer}` };
        const source = entry.kind === "pdf"
          ? await import("@/study/reader/pdfSource").then((module) => module.openPdf(entry.file, headers))
          : await openImage(entry.file, headers);
        if (!live) return source.destroy();
        opened = source;
        setLoaded({ id: entry.id, source });
      } catch {
        if (live) setLoaded({ id: entry.id, failed: true });
      }
    })();
    return () => {
      live = false;
      opened?.destroy();
    };
    // `found` is a new object on every answer; the book's id says when the book itself is another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, token]);

  if (library.state.phase === "loading") return <main className="rdr rdr--message" role="status">Opening the book…</main>;
  if (library.state.phase === "signed-out") {
    return (
      <main className="rdr rdr--message">
        <p>Your sign-in has ended.</p>
        <a href={accountHref(SIGN_IN_PATH)}>Sign in again</a>
        <a href={BOOKS_PATH}>Back to the Books shelves</a>
      </main>
    );
  }
  if (library.state.phase === "unavailable") {
    return (
      <main className="rdr rdr--message">
        <p>{library.state.message}</p>
        <a href={BOOKS_PATH}>Back to the Books shelves</a>
      </main>
    );
  }
  if (!found) {
    return (
      <main className="rdr rdr--message">
        <p>{view?.editor ? "There is no such book." : "There is no such book here. A private book opens only for the owner."}</p>
        <a href={BOOKS_PATH}>Back to the Books shelves</a>
      </main>
    );
  }
  const now = loaded.id === found.book.id ? loaded : null;
  if (now?.failed) {
    return (
      <main className="rdr rdr--message">
        <p>{found.book.title} could not be opened here.</p>
        <a href={BOOKS_PATH}>Back to the Books shelves</a>
      </main>
    );
  }
  if (!now?.source) return <main className="rdr rdr--message" role="status">Opening {found.book.title}…</main>;
  return <PagesReader key={found.book.id} book={found.book} shelf={found.shelf} source={now.source} />;
}
