import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'input, select, textarea, button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * What a dialog does besides show its form: Escape closes it; Tab and Shift+Tab go round the form and never out to the page
 * behind; the page behind does not scroll; focus goes to `first` and, on closing, back to where it was.
 */
export function useModal(form: RefObject<HTMLElement | null>, first: RefObject<HTMLElement | null>, onClose: () => void) {
  // The latest close, so the listener below is set once and never holds an old one.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    first.current?.focus();

    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...(form.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      const head = items[0];
      const last = items[items.length - 1];
      if (!head || !last) return;
      const at = document.activeElement;
      if (!form.current?.contains(at)) {
        event.preventDefault();
        head.focus();
      } else if (event.shiftKey && at === head) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && at === last) {
        event.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", keys, true);
    return () => {
      document.removeEventListener("keydown", keys, true);
      document.body.style.overflow = overflow;
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [form, first]);
}
