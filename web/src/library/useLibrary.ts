import { useCallback, useEffect, useRef, useState } from "react";
import { describeFailure, fetchLibrary, LibraryError } from "./api";
import { endSession, forgetSession, resumeSession, type Session } from "./session";
import type { LibraryView } from "./types";

export type LibraryState =
  | { phase: "loading" }
  | { phase: "ready"; view: LibraryView }
  | { phase: "unavailable"; message: string }
  /** Nobody is signed in, or the sign-in has ended: the library answers only to someone who is. */
  | { phase: "signed-out" };

/**
 * The live library for a page: picks up an earlier sign-in, asks for the shelves (the public books for any signed-in account, every book
 * for an editor), and offers the token the page needs for its own calls. Without a sign-in it asks nothing and says `signed-out`.
 * `reload` asks again, for after a book has been added, changed or removed.
 */
export function useLibrary() {
  const [state, setState] = useState<LibraryState>({ phase: "loading" });
  const [signedIn, setSignedIn] = useState(false);
  const session = useRef<Session | null>(null);

  const load = useCallback(async function load(): Promise<void> {
    // No sign-in, or one that is no longer good (its token cannot be renewed, or the library refuses it): the page says so, and is not an error.
    const ended = () => {
      if (session.current) forgetSession();
      session.current = null;
      setSignedIn(false);
      setState({ phase: "signed-out" });
    };
    try {
      const token = session.current ? await session.current.token() : null;
      if (token === null) return ended();
      setState({ phase: "ready", view: await fetchLibrary(token) });
    } catch (error) {
      if (error instanceof LibraryError && error.status === 401) return ended();
      setState({ phase: "unavailable", message: describeFailure(error) });
    }
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      const resumed = await resumeSession();
      if (!live) return;
      session.current = resumed;
      setSignedIn(resumed !== null);
      await load();
    })();
    return () => {
      live = false;
    };
  }, [load]);

  const token = useCallback(async () => (await session.current?.token()) ?? null, []);

  const signOut = useCallback(() => {
    void endSession();
  }, []);

  return { state, signedIn, token, reload: load, signOut };
}
