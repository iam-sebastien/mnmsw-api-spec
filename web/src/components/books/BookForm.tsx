import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useModal } from "@/hooks/useModal";
import { changeBook, describeFailure, LibraryError, removeBook, uploadBook } from "@/library/api";
import { countPdfPages } from "@/library/pdfPages";
import { MAX_BOOK_BYTES, type LibraryBook, type Visibility } from "@/library/types";
import { sizeLabel } from "@/study/files";

export type BookFormMode = { kind: "add" } | { kind: "edit"; book: LibraryBook; shelf: string };

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
const titleOf = (name: string) => name.replace(/\.[A-Za-z0-9]{2,4}$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);

/**
 * The editor's dialog for the library: add a book (pick a file, say what it is and who may read it, watch it go up) or change one
 * (title, author, shelf, who may read it, or delete it after one question). Private is the first choice for a new book, because
 * most books here are other people's work. Escape, Cancel and the backdrop close it; an upload in flight is stopped by Cancel.
 */
export function BookForm({ mode, shelves, token, onChanged, onClose }: {
  mode: BookFormMode;
  shelves: string[];
  token: () => Promise<string | null>;
  onChanged: () => void;
  onClose: () => void;
}) {
  const ids = useId();
  const editing = mode.kind === "edit" ? mode : null;
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(editing?.book.title ?? "");
  const [author, setAuthor] = useState(editing?.book.author ?? "");
  const [shelf, setShelf] = useState(editing?.shelf ?? shelves[0] ?? "");
  const [visibility, setVisibility] = useState<Visibility>(editing?.book.visibility ?? "private");
  const [pages, setPages] = useState(editing ? String(editing.book.pages) : "1");
  const [counting, setCounting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  const busy = progress !== null;

  const leave = () => {
    cancel.current?.();
    onClose();
  };
  useModal(formRef, firstRef, leave);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null;
    setError("");
    if (chosen && chosen.size > MAX_BOOK_BYTES) {
      setFile(null);
      setError(`That file is ${sizeLabel(chosen.size)}; the limit is ${MAX_BOOK_BYTES / 1024 / 1024} MB.`);
      return;
    }
    setFile(chosen);
    if (!chosen) return;
    setTitle((now) => now || titleOf(chosen.name));
    if (chosen.type === "application/pdf" || /\.pdf$/i.test(chosen.name)) {
      setCounting(true);
      const counted = await countPdfPages(chosen);
      setCounting(false);
      setPages(String(counted ?? 1));
      if (counted === null) setError("The number of pages could not be read from this file. Check the number below.");
    } else {
      setPages("1");
    }
  };

  const fail = (problem: unknown) => {
    setProgress(null);
    cancel.current = null;
    setError(describeFailure(problem));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const count = Number(pages);
    if (!editing && !file) return setError("Choose a file to add.");
    if (!title.trim() || !shelf.trim()) return setError("A title and a shelf are needed.");
    if (!editing && file && /\.pdf$/i.test(file.name) && !(Number.isInteger(count) && count >= 1 && count <= 20_000)) {
      return setError("The number of pages must be a whole number from 1 to 20000.");
    }
    setProgress(0);
    // A fresh token first: a 100 MB upload takes a while, and one that is refused at the door cannot be told why by the browser.
    const bearer = await token();
    if (!bearer) return fail(new LibraryError(401, ""));
    try {
      if (editing) {
        await changeBook(bearer, editing.book.id, { title: title.trim(), author: author.trim(), shelf: shelf.trim(), visibility });
      } else if (file) {
        const upload = uploadBook(bearer, file, { title: title.trim(), author: author.trim(), shelf: shelf.trim(), visibility, pages: count }, (sent, total) => setProgress(Math.round((sent / total) * 100)));
        cancel.current = upload.cancel;
        await upload.done;
      }
      onChanged();
      onClose();
    } catch (problem) {
      fail(problem);
    }
  };

  const remove = async () => {
    if (!editing) return;
    setProgress(0);
    const bearer = await token();
    if (!bearer) return fail(new LibraryError(401, ""));
    try {
      await removeBook(bearer, editing.book.id);
      onChanged();
      onClose();
    } catch (problem) {
      fail(problem);
    }
  };

  return createPortal(
    <div className="nb-back" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) leave(); }}>
      <form ref={formRef} className="nb-modal" role="dialog" aria-modal="true" aria-labelledby={`${ids}-h`} onSubmit={submit}>
        <div className="nb-mhead">
          <h2 id={`${ids}-h`}>{editing ? "Edit book" : "Add a book"}</h2>
          <button type="button" className="nb-x" onClick={leave} aria-label="Close without saving">✕</button>
        </div>
        {editing ? null : (
          <div className="qa-field">
            <label htmlFor={`${ids}-file`}>File (PDF, JPEG, PNG or WebP, up to {MAX_BOOK_BYTES / 1024 / 1024} MB)</label>
            <input id={`${ids}-file`} ref={firstRef} type="file" accept={ACCEPT} onChange={(event) => void pick(event)} disabled={busy} />
          </div>
        )}
        <div className="qa-field">
          <label htmlFor={`${ids}-title`}>Title</label>
          <input id={`${ids}-title`} ref={editing ? firstRef : undefined} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} disabled={busy} />
        </div>
        <div className="nb-row">
          <div className="qa-field">
            <label htmlFor={`${ids}-author`}>Author (as its cover says)</label>
            <input id={`${ids}-author`} value={author} onChange={(event) => setAuthor(event.target.value)} maxLength={80} disabled={busy} />
          </div>
          <div className="qa-field">
            <label htmlFor={`${ids}-shelf`}>Shelf</label>
            <input id={`${ids}-shelf`} list={`${ids}-shelves`} value={shelf} onChange={(event) => setShelf(event.target.value)} maxLength={60} disabled={busy} />
            <datalist id={`${ids}-shelves`}>{shelves.map((name) => <option key={name} value={name}>{name}</option>)}</datalist>
          </div>
        </div>
        {!editing && file && /\.pdf$/i.test(file.name) ? (
          <div className="qa-field">
            <label htmlFor={`${ids}-pages`}>Pages{counting ? " (counting…)" : ""}</label>
            <input id={`${ids}-pages`} type="number" min={1} max={20000} value={pages} onChange={(event) => setPages(event.target.value)} disabled={busy || counting} />
          </div>
        ) : null}
        <fieldset className="bk-who" disabled={busy}>
          <legend>Who may read it</legend>
          <label><input type="radio" name={`${ids}-who`} checked={visibility === "private"} onChange={() => setVisibility("private")} /> Only me, signed in (private)</label>
          <label><input type="radio" name={`${ids}-who`} checked={visibility === "public"} onChange={() => setVisibility("public")} /> Every signed-in visitor (public)</label>
          {visibility === "public" ? <p className="bk-who-note">Make a book public only if you have the right to share it: it is then open to everyone who signs in.</p> : null}
        </fieldset>
        {busy ? (
          <div className="bk-progress" role="status">
            <progress max={100} value={progress ?? 0} aria-label="Upload progress" />
            <span>{confirming ? "Deleting…" : editing ? "Saving…" : `Sending ${file ? sizeLabel(file.size) : ""}… ${progress}%`}</span>
          </div>
        ) : null}
        {error ? <p className="bk-error" role="alert">{error}</p> : null}
        <div className="nb-actions">
          {editing && !confirming && !busy ? <button type="button" className="study-button nb-del" onClick={() => setConfirming(true)}>Delete</button> : null}
          {confirming && !busy ? (
            <span className="nb-confirm" role="alert">
              Delete this book and its file for good?
              <button type="button" className="study-button nb-del" onClick={() => void remove()}>Yes, delete it</button>
              <button type="button" className="study-button" onClick={() => setConfirming(false)}>Keep it</button>
            </span>
          ) : (
            <>
              <button type="button" className="study-button" onClick={leave}>{busy && !editing ? "Stop" : "Cancel"}</button>
              <button type="submit" className="study-button study-button--solid" disabled={busy || counting}>{editing ? "Save changes" : "Add book"}</button>
            </>
          )}
        </div>
      </form>
    </div>,
    document.body,
  );
}
