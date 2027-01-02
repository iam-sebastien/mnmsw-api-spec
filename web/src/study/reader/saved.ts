/**
 * What the reader keeps in the visitor's own browser, and nowhere else: the text settings, the place in each book, and the page
 * sound. Reading works when storage is blocked; the reader then opens on the first question with the usual settings.
 */
export interface Prefs {
  size: "small" | "medium" | "large";
  spacing: "compact" | "relaxed";
  /** Page turns and the moving lines in drawings. The system's reduced-motion setting wins over "animated" (see motionAllowed). */
  motion: "animated" | "still";
}

export const DEFAULT_PREFS: Prefs = { size: "medium", spacing: "relaxed", motion: "animated" };
export const PREF_SIZES: Record<Prefs["size"], number> = { small: 16, medium: 18, large: 21 };
export const PREF_SPACING: Record<Prefs["spacing"], number> = { compact: 1.55, relaxed: 1.9 };

export const PREFS_KEY = "bashdojo:reader-prefs";
export const placeKey = (slug: string) => `bashdojo:book:${slug}`;

export function readPrefs(): Prefs {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "null") as Partial<Prefs> | null;
    if (saved && (saved.size === "small" || saved.size === "medium" || saved.size === "large")
      && (saved.spacing === "compact" || saved.spacing === "relaxed")) {
      return { size: saved.size, spacing: saved.spacing, motion: saved.motion === "still" ? "still" : "animated" };
    }
  } catch {
    // The defaults still work.
  }
  return DEFAULT_PREFS;
}

export function savePrefs(prefs: Prefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Not kept, still read.
  }
}

/** Where to open: the question an address names (?q=12, from 1), else where the visitor left off, else the first. */
export function readPlace(slug: string, count: number): { index: number; start: number } {
  const wanted = Number(new URLSearchParams(window.location.search).get("q"));
  if (Number.isInteger(wanted) && wanted >= 1 && wanted <= count) return { index: wanted - 1, start: 0 };
  try {
    const saved = JSON.parse(window.localStorage.getItem(placeKey(slug)) ?? "null") as { index?: number; start?: number } | null;
    if (saved && Number.isInteger(saved.index) && saved.index! >= 0 && saved.index! < count) {
      return { index: saved.index!, start: Number.isInteger(saved.start) && saved.start! > 0 ? saved.start! : 0 };
    }
  } catch {
    // An unreadable saved place is the same as none.
  }
  return { index: 0, start: 0 };
}

export function savePlace(slug: string, index: number, start: number) {
  try {
    window.localStorage.setItem(placeKey(slug), JSON.stringify({ index, start }));
  } catch {
    // Not kept, still read.
  }
}

/** Where a book of pages (the Books page's PDFs and pictures) opens: the page an address names (?p=5, from 1), else where the visitor left off, else the first. Counted from 0. */
export function readPage(id: string, pages: number): number {
  const wanted = Number(new URLSearchParams(window.location.search).get("p"));
  if (Number.isInteger(wanted) && wanted >= 1 && wanted <= pages) return wanted - 1;
  try {
    const saved = JSON.parse(window.localStorage.getItem(`bashdojo:pages:${id}`) ?? "null") as { page?: number } | null;
    if (saved && Number.isInteger(saved.page) && saved.page! >= 0 && saved.page! < pages) return saved.page!;
  } catch {
    // An unreadable saved place is the same as none.
  }
  return 0;
}

export function savePage(id: string, page: number) {
  try {
    window.localStorage.setItem(`bashdojo:pages:${id}`, JSON.stringify({ page }));
  } catch {
    // Not kept, still read.
  }
}

/** A soft paper rustle, made from a short burst of noise, for people who switch the page sound on. */
export function playPageSound() {
  try {
    const Context = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    const context = new Context();
    const frames = Math.floor(context.sampleRate * 0.08);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) channel[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = 0.08;
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    source.start();
    source.onended = () => void context.close();
  } catch {
    // Sound is an extra; a browser that refuses audio still turns the page.
  }
}
