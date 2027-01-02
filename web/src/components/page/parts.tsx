import { useEffect, useRef, type ReactNode } from "react";
import { VERIFIED_ON, type ContentSection, type Fact } from "@/content/platform";

/** The one heading style every page shares: large, with the last words in the accent. */
export function PageHead({ title, em, note }: { title: string; em: string; note?: string }) {
  return (
    <header className="ph">
      <h1>{title} <em>{em}</em></h1>
      {note && <p>{note}</p>}
    </header>
  );
}

/** Each page in the tour ends the same way: one link, to the next page. */
export function Next({ href, label }: { href: string; label: string }) {
  return (
    <nav className="ph-next" aria-label="Next page">
      <a href={href}><span>Next</span><strong>{label}</strong><i aria-hidden="true">→</i></a>
    </nav>
  );
}

export function Figures({ facts }: { facts: Fact[] }) {
  return (
    <ul className="ph-figures" aria-label="Key facts">
      {facts.map((fact) => (
        <li key={fact.label}><strong>{fact.value}</strong><span>{fact.label}</span></li>
      ))}
    </ul>
  );
}

/** The checked wording for one section, kept for whoever opens it. */
export function SectionDetail({ section }: { section: ContentSection }) {
  return (
    <div className="ph-detail">
      <p>{section.body}</p>
      {section.scope && <p className="ph-detail__scope"><b>Scope</b> {section.scope}</p>}
      <p className="ph-detail__links">
        {section.evidence.map((item) => (
          <a key={item.href + item.label} href={item.href} rel="noreferrer">{item.label} <span aria-hidden="true">↗</span></a>
        ))}
        {section.follow && <a href={section.follow.href}>{section.follow.label} →</a>}
      </p>
    </div>
  );
}

/** What every claim on a page was checked against, and when. */
export function Checked() {
  return (
    <p className="ph-checked">
      Checked against the public repositories and, read-only, the running cluster on <time dateTime={VERIFIED_ON}>{VERIFIED_ON}</time>.
    </p>
  );
}

/**
 * The detail behind a page's one idea: closed until someone asks, and open when the address points inside it, so a link
 * such as /devsecops/admission#production-without-qa lands on the words it names.
 */
export function Fold({ id, openFor = id, summary, children, className }: {
  id?: string; openFor?: string; summary: string; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const open = () => { if (openFor && window.location.hash === `#${openFor}` && ref.current) ref.current.open = true; };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [openFor]);
  return (
    <details ref={ref} id={id} className={`fold${className ? ` ${className}` : ""}`}>
      <summary>{summary}</summary>
      <div role="region" aria-label={summary}>{children}</div>
    </details>
  );
}

/** A row of figures where the number comes first and its name sits under it: a description list, for pages that keep one. */
export function FactList({ label, facts }: { label: string; facts: { label: string; value: string }[] }) {
  return (
    <dl className="ph-facts" aria-label={label}>
      {facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
    </dl>
  );
}
