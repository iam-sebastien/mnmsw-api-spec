import { useEffect, useState } from "react";
import { loadAnswers } from "@/study/answers";
import { STUDY_PATH, bookBySlug, loadBook } from "@/study/books";
import { BookReader } from "@/study/reader/BookReader";
import type { ReaderItem } from "@/study/reader/types";
import "@/styles/study-reader-ui.css";

/**
 * A book's reader (/study/<book>/book), loaded as a page of its own: no site header or footer, the book fills the window. It
 * fetches the book's list and its answers together, and opens on the question an address names (?q=12) or where the visitor left off.
 */
export default function StudyBookReader({ slug }: { slug: string }) {
  const book = bookBySlug(slug);
  const [loaded, setLoaded] = useState<{ slug: string; items?: ReaderItem[]; failed?: boolean }>({ slug: "" });

  useEffect(() => {
    if (!book) return;
    let live = true;
    Promise.all([loadBook(slug), loadAnswers(slug)]).then(
      ([rows, answers]) => {
        if (!live) return;
        if (rows.length === 0 || answers.length !== rows.length) {
          setLoaded({ slug, failed: true });
          return;
        }
        setLoaded({ slug, items: rows.map((row, at) => ({ ...row, html: answers[at]!.html, mmd: answers[at]!.mmd })) });
      },
      () => live && setLoaded({ slug, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [slug, book]);

  const now = loaded.slug === slug ? loaded : null;
  if (!book || now?.failed) {
    return (
      <main className="rdr rdr--message">
        <p>{book ? `The ${book.title} book could not be opened.` : "There is no such book."}</p>
        <a href={STUDY_PATH}>Back to the study questions</a>
      </main>
    );
  }
  if (!now?.items) return <main className="rdr rdr--message" role="status">Opening {book.title}…</main>;
  return <BookReader book={book} items={now.items} />;
}
