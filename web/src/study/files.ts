/**
 * Study files: the books, notes, slides and screenshots a visitor adds, kept in this browser (IndexedDB) and nowhere else, so the
 * site needs no server for them. The file itself and its details are in two stores, so the pages that only list files (progress,
 * search) read the details and never pull a large file into memory.
 */
export const DB_NAME = "bashdojo-study";
const DETAILS = "details";
const BODIES = "bodies";

/** The largest file the library keeps. The browser may keep less; the page says so when it refuses. */
export const MAX_FILE_MB = 100;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

export interface FileDetails {
  id: string;
  /** The name shown: the file's name without its extension. */
  name: string;
  /** The file's own name, with its extension. */
  filename: string;
  mime: string;
  /** The book the file is filed under, or "other". */
  group: string;
  bytes: number;
  added: number;
}

export interface StudyFile extends FileDetails {
  data: ArrayBuffer;
}

/** What the library needs from storage, so the pages can be tested without a browser's IndexedDB. */
export interface FileStore {
  list(): Promise<FileDetails[]>;
  get(id: string): Promise<StudyFile | null>;
  put(file: StudyFile): Promise<void>;
  remove(id: string): Promise<void>;
  regroup(id: string, group: string): Promise<void>;
}

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(DETAILS, { keyPath: "id" });
      request.result.createObjectStore(BODIES, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** One transaction over both stores; resolves with what `work` returns once the transaction has committed. */
async function run<T>(factory: IDBFactory, mode: IDBTransactionMode, work: (details: IDBObjectStore, bodies: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open(factory);
  return new Promise((resolve, reject) => {
    const tx = db.transaction([DETAILS, BODIES], mode);
    const request = work(tx.objectStore(DETAILS), tx.objectStore(BODIES));
    tx.oncomplete = () => {
      db.close();
      resolve(request ? request.result : undefined);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/** The store in the browser's IndexedDB, or nothing where there is none. */
export function browserFileStore(): FileStore | null {
  if (typeof indexedDB === "undefined") return null;
  const factory = indexedDB;
  return {
    async list() {
      return (await run<FileDetails[]>(factory, "readonly", (details) => details.getAll())) ?? [];
    },
    async get(id) {
      const db = await open(factory);
      return new Promise((resolve, reject) => {
        const tx = db.transaction([DETAILS, BODIES], "readonly");
        const details = tx.objectStore(DETAILS).get(id);
        const body = tx.objectStore(BODIES).get(id);
        tx.oncomplete = () => {
          db.close();
          resolve(details.result && body.result ? { ...(details.result as FileDetails), data: (body.result as { data: ArrayBuffer }).data } : null);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      });
    },
    async put(file) {
      const { data, ...details } = file;
      await run(factory, "readwrite", (detailStore, bodyStore) => {
        detailStore.put(details);
        bodyStore.put({ id: file.id, data });
      });
    },
    async remove(id) {
      await run(factory, "readwrite", (detailStore, bodyStore) => {
        detailStore.delete(id);
        bodyStore.delete(id);
      });
    },
    async regroup(id, group) {
      await run(factory, "readwrite", (detailStore) => {
        const found = detailStore.get(id);
        found.onsuccess = () => {
          if (found.result) detailStore.put({ ...(found.result as FileDetails), group });
        };
      });
    },
  };
}

const IMAGES = ["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp"];
const TEXT = ["txt", "md", "markdown", "log", "json", "yaml", "yml", "csv", "tsv", "sh", "bash", "py", "tf", "toml", "ini", "conf", "cfg", "xml", "html", "htm", "js", "ts", "go", "sql", "env", "dockerfile", "svg"];

export type Kind = "pdf" | "image" | "text" | "other";

export const extensionOf = (filename: string) => (filename.includes(".") ? (filename.split(".").pop() as string).toLowerCase() : "");

/** What the page can do with a file: show an image or text in place; a PDF and anything else are downloaded. */
export function kindOf(filename: string): Kind {
  const extension = extensionOf(filename);
  if (extension === "pdf") return "pdf";
  if (IMAGES.includes(extension)) return "image";
  if (TEXT.includes(extension)) return "text";
  return "other";
}

/** "12 KB", "3.4 MB". */
export function sizeLabel(bytes: number): string {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** The name shown for a file: its own name without the last extension (kept whole if that would leave nothing). */
export const displayName = (filename: string) => filename.replace(/\.[A-Za-z0-9]{1,8}$/, "") || filename;
