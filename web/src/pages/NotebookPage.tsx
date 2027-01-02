import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import { NoteEditor, type Draft } from "@/components/notebook/NoteEditor";
import { AccountNote } from "@/components/account/AccountNote";
import { PageHead } from "@/components/page/parts";
import { useAccountsEnabled } from "@/account/enabled";
import { useNotebook, WONT_KEEP } from "@/hooks/useNotebook";
import { BOOKS_PATH } from "@/content/books";
import {
  ALL_CATEGORIES,
  ALL_TAGS,
  CATEGORIES,
  CATEGORY_TONE,
  MAX_BACKUP_BYTES,
  TEMPLATES,
  backupText,
  mergeBackup,
  newId,
  parseBackup,
  snippet,
  tagsOf,
  visibleNotes,
  type Category,
  type Template,
} from "@/content/notebook";
import "@/styles/interview-views.css";
import "@/styles/notebook.css";
import "@/styles/pages.css";
import "@/styles/study.css";

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

const when = (time: number) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * The notebook (/books/notebook, under Books): a notebook the visitor writes in. A note has a title, a category, tags and text; they are listed newest first, found
 * by a search or by category and tag, opened in a dialog, and kept in this browser's storage, with a backup file to take them elsewhere
 * and bring them back. The page has no notes of its own and sends nothing to the server (content/notebook.ts).
 */
export function NotebookPage() {
  const ids = useId();
  const { notes, keep, status, setStatus } = useNotebook();
  const accounts = useAccountsEnabled();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [tag, setTag] = useState(ALL_TAGS);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [menu, setMenu] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  // The Templates list closes on a press outside it and on Escape, which returns focus to its button.
  useEffect(() => {
    if (!menu) return;
    const outside = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);

  const tags = useMemo(() => tagsOf(notes), [notes]);
  // A tag filter that no note carries any more (the last note with it was deleted or edited) is no filter at all.
  const activeTag = tag === ALL_TAGS || tags.includes(tag) ? tag : ALL_TAGS;
  const shown = useMemo(() => visibleNotes(notes, { query, category, tag: activeTag }), [notes, query, category, activeTag]);
  const countOf = (name: Category) => notes.filter((note) => note.category === name).length;

  const open = (from?: Template) => {
    setMenu(false);
    setDraft({ id: newId(), fresh: true, title: from?.title ?? "", category: from?.category ?? "Learning", tags: from?.tags ?? [], body: from?.body ?? "" });
  };

  const exportNotes = () => {
    try {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([backupText(notes)], { type: "application/json" }));
      link.download = `notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setStatus(`Saved ${plural(notes.length, "note")} to a file.`);
    } catch {
      setStatus("The file could not be made in this browser, so nothing was saved.");
    }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setStatus(`${file.name} is larger than 2 MB, so nothing was changed.`);
      return;
    }
    const incoming = parseBackup(await file.text().catch(() => ""));
    if (!incoming) {
      setStatus("That file isn't a notes backup from this site, so nothing was changed.");
      return;
    }
    const { notes: merged, added, already } = mergeBackup(notes, incoming);
    if (!keep(merged)) return;
    const left = already > 0 ? `; ${already} already here ${already === 1 ? "was" : "were"} left as ${already === 1 ? "it is" : "they are"}` : "";
    setStatus((current) => (current === WONT_KEEP ? current : `Added ${plural(added, "note")}${left}.`));
  };

  // Four tiles: all the notes, then the three kinds a DevOps notebook fills fastest. Reference notes count in the total.
  const stats: [string, number, "info" | "ok" | "warn" | "bad"][] = [
    ["Total notes", notes.length, "info"],
    ...(["Learning", "Troubleshooting", "Production"] as const).map((name) => [name, countOf(name), CATEGORY_TONE[name]] as [string, number, "info" | "ok" | "warn" | "bad"]),
  ];

  return (
    <main className="pf shell qa nb">
      <p className="nb-backlink"><a href={BOOKS_PATH}>← Books</a></p>
      <PageHead title="Your" em="notes." note={accounts ? "Your DevOps second brain. Saved in this browser, and in your account when you are signed in." : "Your DevOps second brain. Saved in this browser, on this device."} />
      <AccountNote what="notes" />

      <div className="nb-tools">
        <div className="nb-menu" ref={menuRef}>
          <button ref={menuButton} type="button" className="study-button" aria-expanded={menu} aria-controls={`${ids}-templates`} onClick={() => setMenu((now) => !now)}>Templates</button>
          {menu ? (
            <ul id={`${ids}-templates`} className="nb-templates" aria-label="Start from a template">
              {TEMPLATES.map((template) => (
                <li key={template.name}><button type="button" onClick={() => open(template)}>{template.name}<em>{template.category}</em></button></li>
              ))}
            </ul>
          ) : null}
        </div>
        <button type="button" className="study-button" disabled={notes.length === 0} onClick={exportNotes} title="Save all notes to a file">Export</button>
        <button type="button" className="study-button" onClick={() => picker.current?.click()} title="Add notes from a backup file">Import</button>
        <input ref={picker} type="file" accept="application/json,.json" hidden onChange={importFile} aria-label="Choose a notes backup file" />
        <button type="button" className="study-button study-button--solid" onClick={() => open()}>+ New note</button>
      </div>

      <p className="nb-status" role="status">{status}</p>

      <ul className="nb-stats" aria-label="Note counts">
        {stats.map(([label, count, tone]) => (
          <li key={label} className={`nb-stat nb-${tone}`}><span>{label}</span><b>{count}</b></li>
        ))}
      </ul>

      <div className="nb-bar">
        <div className="qa-field">
          <label htmlFor={`${ids}-q`}>Search notes</label>
          <input id={`${ids}-q`} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search notes…" autoComplete="off" spellCheck={false} />
        </div>
        <div className="qa-field">
          <label htmlFor={`${ids}-c`}>Category</label>
          <select id={`${ids}-c`} value={category} onChange={(event) => setCategory(event.target.value)}>
            <option>{ALL_CATEGORIES}</option>
            {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <div className="qa-field">
          <label htmlFor={`${ids}-t`}>Tag</label>
          <select id={`${ids}-t`} value={activeTag} onChange={(event) => setTag(event.target.value)}>
            <option>{ALL_TAGS}</option>
            {tags.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="nb-empty">
          <p>No notes yet.</p>
          <p>Start with a blank note, or pick a template from the Templates button.</p>
          <button type="button" className="study-button study-button--solid" onClick={() => open()}>+ New note</button>
        </div>
      ) : shown.length === 0 ? (
        <p className="nb-none">No notes match that search.</p>
      ) : (
        <ul className="nb-grid">
          {shown.map((note) => (
            <li key={note.id}>
              <button type="button" className="nb-card" aria-haspopup="dialog" onClick={() => setDraft({ ...note, fresh: false })}>
                <span className="nb-title">{note.title}</span>
                <span className={`nb-chip nb-${CATEGORY_TONE[note.category]}`}>{note.category}</span>
                <span className="nb-snip">{snippet(note.body)}</span>
                {note.tags.length > 0 ? <span className="nb-tags">{note.tags.map((name) => <i key={name}>{name}</i>)}</span> : null}
                <time dateTime={new Date(note.updated).toISOString()}>{when(note.updated)}</time>
              </button>
            </li>
          ))}
        </ul>
      )}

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
