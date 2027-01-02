import { useEffect, useState } from "react";
import { BOOKS_PATH } from "@/content/books";
import { bookById } from "@/content/bookshelf";
import { PagesReader } from "@/study/reader/PagesReader";
import { openImage, type PageSource } from "@/study/reader/pageSource";
import "@/styles/study-reader-ui.css";

/**
 * A book from the Books page (/books/<id>), loaded as a page of its own the way an interview book's reader is (no site header or
 * footer, the book fills the window). A PDF is opened with pdf.js, which is fetched with this page and not before; a picture needs
 * nothing more than the browser.
 */
export default function BooksReaderPage({ id }: { id: string }) {
  const found = bookById(id);
  const [loaded, setLoaded] = useState<{ id: string; source?: PageSource; failed?: boolean }>({ id: "" });

  useEffect(() => {
    const entry = bookById(id);
    if (!entry) return;
    let live = true;
    let opened: PageSource | undefined;
    const open = entry.book.kind === "pdf"
      ? import("@/study/reader/pdfSource").then((module) => module.openPdf(entry.book.file))
      : openImage(entry.book.file);
    open.then(
      (source) => {
        if (!live) {
          source.destroy();
          return;
        }
        opened = source;
        setLoaded({ id, source });
      },
      () => live && setLoaded({ id, failed: true }),
    );
    return () => {
      live = false;
      opened?.destroy();
    };
  }, [id]);

  const now = loaded.id === id ? loaded : null;
  if (!found || now?.failed) {
    return (
      <main className="rdr rdr--message">
        <p>{found ? `${found.book.title} could not be opened here.` : "There is no such book."}</p>
        {found ? <a href={found.book.file} target="_blank" rel="noopener">Open the file itself in a new tab</a> : null}
        <a href={BOOKS_PATH}>Back to the Books shelves</a>
      </main>
    );
  }
  if (!now?.source) return <main className="rdr rdr--message" role="status">Opening {found.book.title}…</main>;
  return <PagesReader key={id} book={found.book} shelf={found.shelf.name} source={now.source} />;
}
