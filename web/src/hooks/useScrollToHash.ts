import { useEffect } from "react";

/**
 * Makes links such as /decisions#limits land on their target. Pages are rendered by script, and the journal is loaded
 * lazily, so the browser's own jump to the fragment happens before the target exists. This waits for the element with
 * that id to appear, jumps to it once, and gives up after `timeoutMs`.
 */
export function useScrollToHash(timeoutMs = 4000) {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return undefined;

    const jump = (): boolean => {
      const target = document.getElementById(id);
      if (!target) return false;
      target.scrollIntoView({ block: "start", behavior: "instant" });
      return true;
    };
    if (jump()) return undefined;

    const observer = new MutationObserver(() => {
      if (jump()) stop();
    });
    const timer = window.setTimeout(() => stop(), timeoutMs);
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
    observer.observe(document.body, { childList: true, subtree: true });
    return stop;
  }, [timeoutMs]);
}
