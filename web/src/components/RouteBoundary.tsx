import { Component, type ReactNode } from "react";
import { RouteFallback } from "./RouteFallback";

/**
 * Catches what a page throws while it draws, so the visitor gets a sentence and a way out instead of a blank window. It sits around
 * the routed content (the header and footer stay, so the way to any other page stays), around the book readers, and once around the
 * whole application for a fault in the frame itself.
 *
 * The one fault with a known cure is a script that no longer exists: a tab that was opened before a new build went out asks for
 * `assets/Page-AbCd1234.js`, which the new build has replaced, and the import fails. Reloading fetches the new page shell, which names
 * the new files. That is tried once for the tab per minute; a second failure inside the minute means the reload did not help, so the
 * message is shown instead of reloading in a loop.
 */

export const CHUNK_RELOAD_KEY = "bashdojo:chunk-reload";
const CHUNK_RELOAD_WINDOW_MS = 60_000;

// What browsers say when `import()` cannot fetch a script: Chrome and Edge, Firefox, Safari, and the older bundlers' own wording.
const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|Loading chunk [^ ]+ failed|ChunkLoadError/i;

export function isChunkLoadError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return CHUNK_ERROR.test(text);
}

/** Whether this tab may reload for a missing script now: not if it did so in the last minute, and not if it cannot remember (no storage, so no way to stop a loop). */
export function mayReloadForChunk(now: number = Date.now(), storage: Pick<Storage, "getItem" | "setItem"> | null = sessionStore()): boolean {
  if (!storage) return false;
  try {
    const last = Number(storage.getItem(CHUNK_RELOAD_KEY));
    if (Number.isFinite(last) && last > 0 && now - last < CHUNK_RELOAD_WINDOW_MS) return false;
    storage.setItem(CHUNK_RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** The one thing here that touches the window, so a test can stand in for it. */
export const pageActions = {
  reload: () => window.location.reload(),
};

export class RouteBoundary extends Component<{ children: ReactNode }, { failed: boolean; reloading: boolean }> {
  state = { failed: false, reloading: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error) && mayReloadForChunk()) {
      this.setState({ reloading: true });
      pageActions.reload();
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.state.reloading) return <RouteFallback>Reloading…</RouteFallback>;
    // The same address again: a link, so it works as a reload whether or not the page's script is still running.
    const here = `${window.location.pathname}${window.location.search}`;
    return (
      <main className="page shell route-error" role="alert">
        <p className="eyebrow">DID NOT LOAD</p>
        <h1>This page did not load.</h1>
        <p>It may have been updated while this tab was open, or the connection dropped. Reloading usually fixes it.</p>
        <p className="route-error__actions">
          <a className="text-link" href={here}>Reload this page</a>
          <a className="text-link" href="/">Return home ↗</a>
        </p>
      </main>
    );
  }
}
