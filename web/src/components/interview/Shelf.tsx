import { GROUPS, TOPICS, questionsFor } from "@/content/interview";

/** The books on the shelf, under their headings. Each links to its list further down the page. */
export function Shelf() {
  return (
    <nav className="qa-shelf" aria-label="Topics">
      {GROUPS.map((group) => {
        const books = group.topics.map((id) => TOPICS.find((topic) => topic.id === id)!);
        const questions = books.reduce((sum, book) => sum + questionsFor(book.id).length, 0);
        return (
          <div key={group.id} className="qa-group" role="group" aria-labelledby={`group-${group.id}`}>
            <div className="qa-group__head">
              <p id={`group-${group.id}`} className="qa-group__label">{group.label}</p>
              <p className="qa-group__line">{group.line}</p>
              <p className="qa-group__count">{books.length} books · {questions} questions</p>
            </div>
            <ul>
              {books.map((topic) => (
                <li key={topic.id}>
                  <a href={`#topic-${topic.id}`}>
                    <span className="qa-shelf__label">{topic.label}</span>
                    <span className="qa-shelf__count">{questionsFor(topic.id).length}</span>
                    <span className="qa-shelf__unit">questions</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
