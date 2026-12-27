export type View = "books" | "list" | "cards";

const VIEWS: { id: View; label: string }[] = [
  { id: "books", label: "Books" },
  { id: "list", label: "List" },
  { id: "cards", label: "Flashcards" },
];

/** Three ways to read the same questions. Pressed, not tabs: nothing here moves focus or hides the rest of the page's controls. */
export function ViewSwitch({ view, onChange }: { view: View; onChange: (next: View) => void }) {
  return (
    <div className="qa-views" role="group" aria-label="View">
      {VIEWS.map((option) => (
        <button key={option.id} type="button" aria-pressed={view === option.id} onClick={() => onChange(option.id)}>{option.label}</button>
      ))}
    </div>
  );
}
