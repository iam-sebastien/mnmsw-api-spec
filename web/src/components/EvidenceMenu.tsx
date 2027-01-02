import { useEffect, useId, useRef, useState } from "react";
import { EVIDENCE_LABEL, evidenceCurrent, evidenceLinks, inEvidence } from "@/content/evidence";
import "@/styles/evidence.css";

function Chevron() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="m2 3.75 3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The "Evidence" group of both headers. Wide: a button that opens a short list under it (a disclosure, not an ARIA menu:
 * the links stay in the tab order and Tab moves through them). Narrow: no button at all; the links sit in the header's
 * folded menu under their own heading, so a phone never has a toggle inside a toggle.
 */
export function EvidenceMenu({ activePath, compact, variant, onNavigate }: {
  activePath: string;
  /** The header is showing its folded menu. */
  compact: boolean;
  variant: "site" | "eagle";
  /** Called when a link is chosen, so a folded menu can close. */
  onNavigate?: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const within = inEvidence(activePath);

  useEffect(() => {
    if (!open || compact) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open, compact]);

  const links = evidenceLinks().map((link) => (
    <li key={link.href}>
      <a href={link.href} aria-current={evidenceCurrent(activePath, link.href)} onClick={onNavigate}>
        {link.label}
      </a>
    </li>
  ));

  if (compact) {
    return (
      <div className={`evidence evidence--${variant} evidence--group`} role="group" aria-labelledby={`${id}-heading`}>
        <p id={`${id}-heading`} className="evidence-heading">{EVIDENCE_LABEL}</p>
        <ul className="evidence-list">{links}</ul>
      </div>
    );
  }

  return (
    <div
      ref={root}
      className={`evidence evidence--${variant}`}
      // Tabbing past the last link closes the list; moving between its own links does not.
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="evidence-trigger"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        data-current={within || undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {EVIDENCE_LABEL}
        <Chevron />
      </button>
      <ul id={`${id}-list`} className="evidence-list" hidden={!open}>{links}</ul>
    </div>
  );
}
