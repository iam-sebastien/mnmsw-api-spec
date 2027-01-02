import { useState } from "react";
import { getStorage } from "@/lib/storage";
import { loadNotes, saveNotes, type NoteEntry } from "@/content/notebook";

export const WONT_KEEP = "This browser would not store the notes, so they will be gone when this page closes. Use Export to keep a copy.";

/**
 * The visitor's written notes, as the notebook page and the Books page both use them: read from this browser's storage once, and
 * kept there whenever they change. `keep` takes the whole new list. Too big for the browser's storage: nothing changes and
 * it says so. Refused by the browser: shown now, and the person is told it will not last.
 */
export function useNotebook() {
  const [notes, setNotes] = useState<NoteEntry[]>(() => loadNotes(getStorage()));
  const [status, setStatus] = useState("");

  const keep = (next: NoteEntry[]): boolean => {
    const result = saveNotes(getStorage(), next);
    if (result === "too-big") {
      setStatus("That is more than this browser can keep for this site, so nothing was changed. Export what you have, then delete some notes.");
      return false;
    }
    setNotes(next);
    if (result === "refused") setStatus(WONT_KEEP);
    return true;
  };

  return { notes, keep, status, setStatus };
}
