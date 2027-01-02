import { topicOf, type Question } from "@/content/interview";
import { CardDeck } from "./CardDeck";
import { Answer } from "./QuestionFold";

/** The platform's questions as cards, each filed under its book (CardDeck holds the behaviour). */
export function Flashcards({ deck }: { deck: Question[] }) {
  return <CardDeck cards={deck.map((question) => ({ id: question.id, tag: topicOf(question).label, question: question.question, answer: <Answer question={question} /> }))} />;
}
