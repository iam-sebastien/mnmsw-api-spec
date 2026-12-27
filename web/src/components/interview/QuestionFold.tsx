import type { Question } from "@/content/interview";

/** An answer: the page's own words, then its stated limit, the files behind it and the page that shows it. */
export function Answer({ question }: { question: Question }) {
  return (
    <div className="qa-answer">
      {question.answer.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {question.limit ? <p className="qa-limit"><strong>Limit.</strong> {question.limit}</p> : null}
      {question.sources.length > 0 ? (
        <ul className="qa-sources" aria-label="Sources">
          {question.sources.map((source) => (
            <li key={source.href}><a href={source.href} rel="noreferrer">{source.label} <span aria-hidden="true">↗</span><span className="sr-only"> (external site)</span></a></li>
          ))}
        </ul>
      ) : null}
      {question.follow ? <a className="qa-follow" href={question.follow.href}>{question.follow.label} <span aria-hidden="true">→</span></a> : null}
    </div>
  );
}

/**
 * A question and its answer. Closed until asked for, so the list reads as a list; native details, so keys and screen readers
 * work without script. In the flat list, `book` says which book the question belongs to.
 */
export function Fold({ question, open, book }: { question: Question; open: boolean | undefined; book?: string }) {
  return (
    <li>
      <details id={question.id} className="qa-item" open={open}>
        <summary>{book ? <><span>{question.question}</span><span className="qa-tag">{book}</span></> : question.question}</summary>
        <Answer question={question} />
      </details>
    </li>
  );
}
