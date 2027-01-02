import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QUESTIONS, questionsFor } from "@/content/interview";
import { Flashcards } from "./Flashcards";

const DECK = [questionsFor("kubernetes")[7], questionsFor("architecture")[15], questionsFor("ci-cd")[2]];
const [first, second, third] = DECK;

const next = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));
const previous = () => fireEvent.click(screen.getByRole("button", { name: "Previous" }));
const flip = (name: "Show answer" | "Hide answer" = "Show answer") => fireEvent.click(screen.getByRole("button", { name }));
const heading = () => screen.getByRole("heading", { level: 2 }).textContent;

describe("Flashcards", () => {
  it("draws nothing for an empty deck", () => {
    const { container } = render(<Flashcards deck={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("starts at the first card, says where it is and whose book it is from, and keeps the answer hidden", () => {
    render(<Flashcards deck={DECK} />);

    expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
    expect(heading()).toBe(first.question);
    expect(screen.getByText("Kubernetes")).toBeInTheDocument();
    expect(screen.getByText(first.answer[0])).not.toBeVisible();
  });

  it("opens and closes the answer with the button that controls it, and shows the whole answer: limit, sources and page", () => {
    const withEverything = QUESTIONS.find((question) => question.limit && question.sources.length > 0 && question.follow)!;
    render(<Flashcards deck={[withEverything]} />);
    const button = screen.getByRole("button", { name: "Show answer" });
    const answer = document.getElementById(button.getAttribute("aria-controls")!)!;

    expect(answer).toHaveAttribute("hidden");
    flip();

    expect(answer).not.toHaveAttribute("hidden");
    expect(screen.getByText(withEverything.answer[0])).toBeVisible();
    expect(screen.getByText(withEverything.limit!, { exact: false })).toBeVisible();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([...withEverything.sources.map((source) => source.href), withEverything.follow!.href]);
    expect(screen.getByRole("button", { name: "Hide answer" })).toHaveAttribute("aria-expanded", "true");

    flip("Hide answer");

    expect(answer).toHaveAttribute("hidden");
    expect(screen.getByRole("button", { name: "Show answer" })).toHaveAttribute("aria-expanded", "false");
  });

  it("moves through the deck, hides the answer of the card it leaves, and goes round at both ends", () => {
    render(<Flashcards deck={DECK} />);
    flip();

    next();
    expect(screen.getByText("Card 2 of 3")).toBeInTheDocument();
    expect(heading()).toBe(second.question);
    expect(screen.getByRole("button", { name: "Show answer" })).toHaveAttribute("aria-expanded", "false");

    next();
    expect(heading()).toBe(third.question);
    next();
    expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
    expect(heading()).toBe(first.question);

    previous();
    expect(screen.getByText("Card 3 of 3")).toBeInTheDocument();
    expect(heading()).toBe(third.question);
    previous();
    expect(heading()).toBe(second.question);
  });

  it("follows the arrow keys from any control, and leaves keys with a modifier and every other key alone", () => {
    render(<Flashcards deck={DECK} />);
    const flipButton = screen.getByRole("button", { name: "Show answer" });

    fireEvent.keyDown(flipButton, { key: "ArrowRight" });
    expect(heading()).toBe(second.question);
    fireEvent.keyDown(screen.getByRole("button", { name: "Show answer" }), { key: "ArrowLeft" });
    expect(heading()).toBe(first.question);
    for (const init of [{ key: "ArrowRight", shiftKey: true }, { key: "ArrowRight", altKey: true }, { key: "ArrowRight", ctrlKey: true }, { key: "ArrowRight", metaKey: true }, { key: "ArrowDown" }, { key: "Enter" }]) {
      fireEvent.keyDown(screen.getByRole("button", { name: "Show answer" }), init);
    }

    expect(heading()).toBe(first.question);
    expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
  });

  it("goes round on a deck of one without losing its place", () => {
    render(<Flashcards deck={[first]} />);

    next();
    expect(screen.getByText("Card 1 of 1")).toBeInTheDocument();
    previous();
    expect(screen.getByText("Card 1 of 1")).toBeInTheDocument();
    expect(heading()).toBe(first.question);
  });

  it("announces the card politely when it changes", () => {
    render(<Flashcards deck={DECK} />);

    expect(screen.getByRole("article")).toHaveAttribute("aria-live", "polite");
  });
});
