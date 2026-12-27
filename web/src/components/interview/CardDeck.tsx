import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export interface DeckCard {
  id: string;
  /** What the card is filed under, above its question. */
  tag: string;
  question: string;
  /** Drawn only while the answer is shown. */
  answer: ReactNode;
}

/**
 * Cards one at a time, answer hidden until asked for. The controls stay above the card so they do not move when the
 * answer opens. Next after the last card goes back to the first; the arrow keys do the same from any of the three buttons.
 * The parent gives it a new key when the cards change, so it always starts at the first card.
 * Flashcards (the platform's questions) and NoteCards (the visitor's notes) are the two decks.
 */
export function CardDeck({ cards }: { cards: DeckCard[] }) {
  const [position, setPosition] = useState(0);
  const [shown, setShown] = useState(false);
  const answerId = useId();
  if (cards.length === 0) return null;
  const at = position % cards.length;
  const card = cards[at]!;
  const go = (step: number) => {
    setPosition((current) => (current + step + cards.length) % cards.length);
    setShown(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    }
  };

  return (
    <section className="qa-cards" aria-label="Flashcards">
      <div className="qa-cards__bar">
        <button type="button" onKeyDown={onKeyDown} onClick={() => go(-1)}>Previous</button>
        <button type="button" className="qa-cards__flip" aria-expanded={shown} aria-controls={answerId} onKeyDown={onKeyDown} onClick={() => setShown((value) => !value)}>
          {shown ? "Hide answer" : "Show answer"}
        </button>
        <button type="button" onKeyDown={onKeyDown} onClick={() => go(1)}>Next</button>
        <p className="qa-cards__position">Card {at + 1} of {cards.length}</p>
      </div>
      <article className="qa-card" aria-live="polite">
        <p className="qa-card__tag">{card.tag}</p>
        <h2 className="qa-card__question">{card.question}</h2>
        <div id={answerId} hidden={!shown}>
          {card.answer}
        </div>
      </article>
    </section>
  );
}
