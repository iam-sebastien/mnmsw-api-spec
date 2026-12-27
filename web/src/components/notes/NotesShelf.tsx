import { plural } from "@/content/notes";

export interface ShelfBook {
  name: string;
  count: number;
  /** The book's list further down the page. */
  href: string;
}

export interface ShelfGroup {
  label: string;
  books: ShelfBook[];
}

/** The books on the shelf, one heading for each file that was added. Each book links to its list further down the page. */
export function NotesShelf({ groups }: { groups: ShelfGroup[] }) {
  // Before any file is added the shelf shows its place, so the page reads the same empty as full.
  if (groups.length === 0) {
    return (
      <div className="qa-shelf notes-shelf">
        <div className="qa-group">
          <div className="qa-group__head">
            <p className="qa-group__label">No files yet</p>
            <p className="qa-group__count">0 books · 0 notes</p>
          </div>
          <p className="notes-shelf__empty">Books appear here, under a heading for each file you add.</p>
        </div>
      </div>
    );
  }
  return (
    <nav className="qa-shelf notes-shelf" aria-label="Books">
      {groups.map((group, index) => {
        const notes = group.books.reduce((sum, book) => sum + book.count, 0);
        return (
          <div key={group.label} className="qa-group" role="group" aria-labelledby={`notes-group-${index}`}>
            <div className="qa-group__head">
              <p id={`notes-group-${index}`} className="qa-group__label">{group.label}</p>
              <p className="qa-group__count">{plural(group.books.length, "book")} · {plural(notes, "note")}</p>
            </div>
            <ul>
              {group.books.map((book) => (
                <li key={book.name}>
                  <a href={book.href}>
                    <span className="qa-shelf__label">{book.name}</span>
                    <span className="qa-shelf__count">{book.count}</span>
                    <span className="qa-shelf__unit">{book.count === 1 ? "note" : "notes"}</span>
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
