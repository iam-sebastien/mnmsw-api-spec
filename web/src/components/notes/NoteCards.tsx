import type { Listed } from "@/content/notes";
import { CardDeck } from "@/components/interview/CardDeck";
import { NoteAnswer } from "./NoteFold";

/** The notes as cards, each filed under its book (CardDeck holds the behaviour). */
export function NoteCards({ notes }: { notes: Listed[] }) {
  return <CardDeck cards={notes.map(({ note, key }) => ({ id: key, tag: note.book, question: note.question, answer: <NoteAnswer blocks={note.answer} /> }))} />;
}
