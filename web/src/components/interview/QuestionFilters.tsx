import { useId } from "react";
import { NO_FILTERS, QUESTIONS, TOPICS, type Filters, type TopicId } from "@/content/interview";

/** What the visitor typed or chose, as a sentence for the status line; empty when nothing narrows the questions. */
export function filterStatus(filters: Filters, found: number): string {
  const search = filters.search.trim();
  const others = filters.topic !== "all" || filters.limitOnly;
  if (found > 0) return search || others ? `${found} of ${QUESTIONS.length} questions` : "";
  if (search) return `No question has all of “${search}”${others ? " with these filters" : ""}.`;
  return "No question matches these filters.";
}

export function isFiltering(filters: Filters): boolean {
  return filters.search.trim().length > 0 || filters.topic !== "all" || filters.limitOnly;
}

/** Words, one book, and only the questions whose page states a limit. The same three narrow every view. */
export function QuestionFilters({ filters, found, onChange }: { filters: Filters; found: number; onChange: (next: Filters) => void }) {
  const searchId = useId();
  const topicId = useId();
  const status = filterStatus(filters, found);
  return (
    <div className="qa-filters">
      <div className="qa-field">
        <label htmlFor={searchId}>Filter the questions</label>
        <input id={searchId} type="search" value={filters.search} onChange={(event) => onChange({ ...filters, search: event.target.value })} autoComplete="off" spellCheck={false} />
      </div>
      <div className="qa-field">
        <label htmlFor={topicId}>Book</label>
        <select id={topicId} value={filters.topic} onChange={(event) => onChange({ ...filters, topic: event.target.value as TopicId | "all" })}>
          <option value="all">All books</option>
          {TOPICS.map((topic) => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
        </select>
      </div>
      <label className="qa-check">
        <input type="checkbox" checked={filters.limitOnly} onChange={(event) => onChange({ ...filters, limitOnly: event.target.checked })} />
        <span>Only questions that state a limit</span>
      </label>
      <p role="status" className="qa-count">{status}</p>
      {isFiltering(filters) ? <button type="button" className="qa-clear" onClick={() => onChange(NO_FILTERS)}>Clear filters</button> : null}
    </div>
  );
}
