import { useCallback, useEffect, useId, useRef, useState } from "react";
import "@/styles/notes.css";
import "@/styles/study.css";
import { BOOKS } from "./books";
import { FileViewer } from "./FileViewer";
import {
  MAX_FILE_BYTES,
  MAX_FILE_MB,
  browserFileStore,
  displayName,
  extensionOf,
  sizeLabel,
  type FileDetails,
  type FileStore,
  type StudyFile,
} from "./files";

const GROUPS = [...BOOKS.map((book) => ({ slug: book.slug, title: book.title })), { slug: "other", title: "Other" }];
const groupTitle = (slug: string) => (GROUPS.find((group) => group.slug === slug) ?? GROUPS[GROUPS.length - 1]!).title;
export const GROUP_KEY = "bashdojo:study-group";

const remember = (value: string) => {
  try {
    localStorage.setItem(GROUP_KEY, value);
  } catch {
    // A browser that keeps nothing still lets the choice stand for this visit.
  }
};
const remembered = () => {
  try {
    const value = localStorage.getItem(GROUP_KEY);
    return value && GROUPS.some((group) => group.slug === value) ? value : "other";
  } catch {
    return "other";
  }
};

const KEEPS_NOTHING = "This browser will not let the site keep files, so adding files is switched off here.";
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

interface Props {
  /** Show only one book's files, and file new ones under it; without it, every file and a choice of group. */
  group?: string;
  /** Where files are kept; the browser's own by default. */
  store?: FileStore | null;
}

/**
 * The visitor's own study files, kept in this browser: add a file once, open it any time on this device. Nothing is uploaded; the
 * page has no server side for it. Files can be dropped on the section.
 */
export function StudyLibrary({ group, store: given }: Props) {
  const ids = useId();
  const [store] = useState(() => (given === undefined ? browserFileStore() : given));
  const [files, setFiles] = useState<FileDetails[]>([]);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState<StudyFile | null>(null);
  const [over, setOver] = useState(false);
  const [pick, setPick] = useState(remembered);
  const [filter, setFilter] = useState("all");
  const input = useRef<HTMLInputElement>(null);

  const list = useCallback(async () => (store ? (await store.list()).sort((a, b) => b.added - a.added) : []), [store]);
  const refresh = async () => {
    try {
      setFiles(await list());
    } catch {
      setMessage(KEEPS_NOTHING);
    }
  };

  useEffect(() => {
    let current = true;
    list().then(
      (all) => current && setFiles(all),
      () => current && setMessage(KEEPS_NOTHING),
    );
    return () => {
      current = false;
    };
  }, [list]);

  // Files can be dropped on the section. Added as listeners, not in the markup, because dropping is only a shortcut to the Add button.
  const section = useRef<HTMLElement>(null);
  const addRef = useRef<(files: FileList | File[] | null) => Promise<void>>(async () => {});
  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const enter = (event: DragEvent) => {
      event.preventDefault();
      setOver(true);
    };
    const leave = () => setOver(false);
    const drop = (event: DragEvent) => {
      event.preventDefault();
      setOver(false);
      void addRef.current(event.dataTransfer?.files ?? null);
    };
    node.addEventListener("dragover", enter);
    node.addEventListener("dragleave", leave);
    node.addEventListener("drop", drop);
    return () => {
      node.removeEventListener("dragover", enter);
      node.removeEventListener("dragleave", leave);
      node.removeEventListener("drop", drop);
    };
  }, []);

  const target = group ?? pick;

  const add = async (list: FileList | File[] | null) => {
    if (!store || !list) return;
    const picked = Array.from(list);
    const good = picked.filter((file) => file.size <= MAX_FILE_BYTES);
    const skipped = picked.length - good.length;
    try {
      for (const file of good) {
        await store.put({
          id: newId(),
          name: displayName(file.name),
          filename: file.name,
          mime: file.type,
          group: target,
          bytes: file.size,
          added: Date.now(),
          data: await file.arrayBuffer(),
        });
      }
    } catch {
      setMessage("Could not keep that file: this browser's storage for the site is full.");
      await refresh();
      return;
    }
    const lines: string[] = [];
    if (good.length) lines.push(`Added ${good.length} ${good.length === 1 ? "file" : "files"} to ${groupTitle(target)}.`);
    if (skipped) lines.push(`${skipped} skipped: over ${MAX_FILE_MB} MB.`);
    setMessage(lines.join(" "));
    await refresh();
  };

  useEffect(() => {
    addRef.current = add;
  });

  const open = async (id: string) => {
    if (!store) return;
    setReading(await store.get(id));
  };
  const remove = async (file: FileDetails) => {
    if (!store || !window.confirm(`Remove “${file.name}” from this browser?`)) return;
    await store.remove(file.id);
    setMessage(`Removed “${file.name}”.`);
    await refresh();
  };
  const move = async (file: FileDetails, to: string) => {
    if (!store) return;
    await store.regroup(file.id, to);
    setMessage(`Moved “${file.name}” to ${groupTitle(to)}.`);
    await refresh();
  };
  const close = useCallback(() => setReading(null), []);

  const groupOf = (file: FileDetails) => file.group || "other";
  const mine = group ? files.filter((file) => groupOf(file) === group) : files;
  const counts = GROUPS.map((entry) => ({ entry, count: files.filter((file) => groupOf(file) === entry.slug).length })).filter((one) => one.count > 0);
  const shown = !group && filter !== "all" ? mine.filter((file) => groupOf(file) === filter) : mine;

  return (
    <section ref={section} id="study-files" className={`study-lib${over ? " study-lib--over" : ""}`} aria-labelledby={`${ids}-title`}>
      <div className="qa-topic__head">
        <h2 id={`${ids}-title`}>{group ? `Your files for ${groupTitle(group)}` : "Your study files"}</h2>
        <p>{mine.length} {mine.length === 1 ? "file" : "files"}</p>
      </div>
      <p className="study-lib__blurb">
        Add your own books, notes, slides and screenshots, and file them under a book such as Kubernetes or Linux. They are kept in this
        browser, on this device, and are not uploaded anywhere. You can also drop files on this section. Clearing this site’s data removes them.
      </p>
      {store === null ? <p className="study-lib__blurb" role="status">This browser has no storage the site can use for files, so they cannot be added here.</p> : null}

      <div className="study-lib__controls">
        {!group ? (
          <div className="qa-field">
            <label htmlFor={`${ids}-group`}>Add to</label>
            <select id={`${ids}-group`} value={pick} onChange={(event) => { setPick(event.target.value); remember(event.target.value); }}>
              {GROUPS.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.title}</option>)}
            </select>
          </div>
        ) : null}
        <button type="button" className="study-button study-button--solid" disabled={store === null} onClick={() => input.current?.click()}>Add files to {groupTitle(target)}</button>
        <input ref={input} type="file" multiple hidden aria-label="Add study files" onChange={(event) => { void add(event.target.files); event.target.value = ""; }} />
      </div>

      {!group && counts.length > 0 ? (
        <div className="study-chips" role="group" aria-label="Show files of one book">
          <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All <i>{files.length}</i></button>
          {counts.map(({ entry, count }) => (
            <button key={entry.slug} type="button" aria-pressed={filter === entry.slug} onClick={() => setFilter(entry.slug)}>{entry.title} <i>{count}</i></button>
          ))}
        </div>
      ) : null}

      <p className="study-lib__status" role="status">{message}</p>

      {shown.length > 0 ? (
        <ul className="study-files" aria-label="Your files">
          {shown.map((file) => (
            <li key={file.id}>
              <button type="button" className="study-files__open" onClick={() => void open(file.id)} aria-label={`Open ${file.name}`}>
                <strong>{file.name}</strong>
                <span>{(extensionOf(file.filename) || "file").toUpperCase().slice(0, 5)} · {sizeLabel(file.bytes)}{!group ? ` · ${groupTitle(groupOf(file))}` : ""}</span>
              </button>
              <select aria-label={`Book for ${file.name}`} value={groupOf(file)} onChange={(event) => void move(file, event.target.value)}>
                {GROUPS.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.title}</option>)}
              </select>
              <button type="button" className="notes-remove" aria-label={`Remove ${file.name}`} onClick={() => void remove(file)}>Remove</button>
            </li>
          ))}
        </ul>
      ) : store ? <p className="notes-empty">No files here yet.</p> : null}

      {reading ? <FileViewer key={reading.id} file={reading} onClose={close} /> : null}
    </section>
  );
}
