import { useEffect, useState } from "react";
import { INTERVIEW_LEDE, INTERVIEW_TITLE } from "@/content/interviewCopy";
import { NO_FILTERS, QUESTIONS, TOPICS, filtered, interviewStats, questionsFor, topicOf, type Filters } from "@/content/interview";
import { Flashcards } from "@/components/interview/Flashcards";
import { QuestionFilters, isFiltering } from "@/components/interview/QuestionFilters";
import { Fold } from "@/components/interview/QuestionFold";
import { Shelf } from "@/components/interview/Shelf";
import { ViewSwitch, type View } from "@/components/interview/ViewSwitch";
import "@/styles/interview.css";
import "@/styles/interview-views.css";

const STATS = interviewStats();

function isQuestion(id: string): boolean {
  return QUESTIONS.some((question) => question.id === id);
}

/** The address's #fragment, or nothing: a malformed one (a lone "%") is not an error worth a blank page. */
function hashTarget(): string {
  if (typeof window === "undefined") return "";
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
}

/**
 * Questions an interviewer would ask about this platform, in books by topic, as one flat list, or as flashcards. All three
 * read the same questions through the same filters, and each question opens onto the answer the matching page already
 * gives, with the files behind it. Nothing here is written for this page except the questions (content/interview.ts).
 */
export function InterviewPage() {
  const [view, setView] = useState<View>("books");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // A link to one question opens it, on arrival and when the address changes while the page is open.
  const [target, setTarget] = useState(hashTarget);
  useEffect(() => {
    const follow = () => {
      const next = hashTarget();
      if (isQuestion(next)) {
        // Flashcards show one question and have no addresses, so a link to a question leaves them for the books.
        setFilters(NO_FILTERS);
        setView((current) => (current === "cards" ? "books" : current));
      }
      setTarget(next);
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  // The page draws after the browser has looked for the fragment, so it brings the question into view itself.
  useEffect(() => {
    const element = isQuestion(target) ? document.getElementById(target) : null;
    if (element && typeof element.scrollIntoView === "function") element.scrollIntoView({ block: "start" });
  }, [target]);
  const found = filtered(filters);
  const searching = filters.search.trim().length > 0;
  const shown = new Set(found.map((question) => question.id));
  const topics = TOPICS.map((topic) => ({ topic, all: questionsFor(topic.id), listed: questionsFor(topic.id).filter((question) => shown.has(question.id)) }));
  const opened = (id: string) => (searching || id === target ? true : undefined);

  return (
    <main className="qa shell">
      <header className="qa-head">
        <p className="qa-eyebrow">Interview Q&amp;A</p>
        <h1>{INTERVIEW_TITLE}</h1>
        <p className="qa-lede">{INTERVIEW_LEDE}</p>
        <dl className="qa-stats">
          <div><dt>Questions</dt><dd>{STATS.questions}</dd></div>
          <div><dt>Topics</dt><dd>{STATS.topics}</dd></div>
          <div><dt>Sources linked</dt><dd>{STATS.sources}</dd></div>
        </dl>
      </header>

      <ViewSwitch view={view} onChange={setView} />
      {view === "books" ? <Shelf /> : null}
      <QuestionFilters filters={filters} found={found.length} onChange={setFilters} />

      {view === "books" ? topics.map(({ topic, all, listed }) =>
        listed.length === 0 ? null : (
          <section key={topic.id} id={`topic-${topic.id}`} className="qa-topic" aria-labelledby={`heading-${topic.id}`}>
            <div className="qa-topic__head">
              <h2 id={`heading-${topic.id}`}>{topic.label}</h2>
              <p>{isFiltering(filters) ? `${listed.length} of ${all.length}` : `${all.length} questions`}</p>
            </div>
            <ul className="qa-list">
              {listed.map((question) => <Fold key={question.id} question={question} open={opened(question.id)} />)}
            </ul>
            <a className="qa-page" href={topic.href}>{topic.page} <span aria-hidden="true">→</span></a>
          </section>
        ),
      ) : null}

      {view === "list" && found.length > 0 ? (
        <section className="qa-topic" aria-label="All questions">
          <ul className="qa-list">
            {found.map((question) => <Fold key={question.id} question={question} open={opened(question.id)} book={topicOf(question).label} />)}
          </ul>
        </section>
      ) : null}

      {view === "cards" ? <Flashcards key={JSON.stringify(filters)} deck={found} /> : null}
    </main>
  );
}
