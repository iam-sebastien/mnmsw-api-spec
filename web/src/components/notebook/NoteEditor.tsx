import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { CATEGORIES, LIMITS, cleanTags, type Category, type NoteEntry } from "@/content/notebook";

/** A note being written: a new one (`fresh`) or one opened from its card. */
export interface Draft {
  id: string;
  fresh: boolean;
  title: string;
  category: Category;
  tags: string[];
  body: string;
}

const FOCUSABLE = 'input, select, textarea, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * The note dialog. Escape, Cancel and a press on the backdrop close it without saving; Tab stays inside it; the page behind does
 * not scroll; focus goes to the title and, on closing, back to where it was. Deleting asks once, in the dialog, before it does.
 */
export function NoteEditor({ draft, onSave, onClose, onDelete }: {
  draft: Draft;
  onSave: (note: NoteEntry) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  const ids = useId();
  const [fields, setFields] = useState({ title: draft.title, category: draft.category, tagText: draft.tags.join(", "), body: draft.body });
  const [confirming, setConfirming] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // The latest close, so the listener below is set once and never holds an old one.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    titleRef.current?.focus();

    // Escape closes without saving; Tab and Shift+Tab go round the dialog and never out to the page behind it.
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...(formRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const at = document.activeElement;
      if (!formRef.current?.contains(at)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && at === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && at === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", keys, true);
    return () => {
      document.removeEventListener("keydown", keys, true);
      document.body.style.overflow = overflow;
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  const change = (name: keyof typeof fields) => (event: { target: { value: string } }) => setFields((now) => ({ ...now, [name]: event.target.value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      id: draft.id,
      title: fields.title.trim() || "Untitled note",
      category: fields.category,
      tags: cleanTags(fields.tagText.split(",")),
      body: fields.body,
      updated: Date.now(),
    });
  };

  return createPortal(
    <div className="nb-back" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form ref={formRef} className="nb-modal" role="dialog" aria-modal="true" aria-labelledby={`${ids}-h`} onSubmit={submit}>
        <div className="nb-mhead">
          <h2 id={`${ids}-h`}>{draft.fresh ? "New note" : "Edit note"}</h2>
          <button type="button" className="nb-x" onClick={onClose} aria-label="Close without saving">✕</button>
        </div>
        <div className="qa-field">
          <label htmlFor={`${ids}-title`}>Title</label>
          <input id={`${ids}-title`} ref={titleRef} value={fields.title} onChange={change("title")} maxLength={LIMITS.title} placeholder="Kubernetes network policies deep dive" />
        </div>
        <div className="nb-row">
          <div className="qa-field">
            <label htmlFor={`${ids}-cat`}>Category</label>
            <select id={`${ids}-cat`} value={fields.category} onChange={change("category")}>
              {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
            </select>
          </div>
          <div className="qa-field">
            <label htmlFor={`${ids}-tags`}>Tags (comma separated)</label>
            <input id={`${ids}-tags`} value={fields.tagText} onChange={change("tagText")} placeholder="kubernetes, networking" autoCapitalize="none" spellCheck={false} />
          </div>
        </div>
        <div className="qa-field">
          <label htmlFor={`${ids}-body`}>Note</label>
          <textarea id={`${ids}-body`} value={fields.body} onChange={change("body")} rows={10} maxLength={LIMITS.body} placeholder="Write what you want to remember…" />
        </div>
        <div className="nb-actions">
          {!draft.fresh && !confirming ? <button type="button" className="study-button nb-del" onClick={() => setConfirming(true)}>Delete</button> : null}
          {confirming ? (
            <span className="nb-confirm" role="alert">
              Delete this note for good?
              <button type="button" className="study-button nb-del" onClick={() => onDelete(draft.id)}>Yes, delete it</button>
              <button type="button" className="study-button" onClick={() => setConfirming(false)}>Keep it</button>
            </span>
          ) : (
            <>
              <button type="button" className="study-button" onClick={onClose}>Cancel</button>
              <button type="submit" className="study-button study-button--solid">Save note</button>
            </>
          )}
        </div>
      </form>
    </div>,
    document.body,
  );
}
