import { useEffect, useState } from "react";

/** A letter every 130ms going in, 65ms coming out, 2.2 seconds held, a beat of nothing between: slower than the landing page's own word (90, 45, 2000, 320), at the owner's word. */
export const TYPE_MS = 130;
export const DELETE_MS = 65;
export const HOLD_MS = 2200;
export const GAP_MS = 400;

export type Phase = "typing" | "holding" | "deleting";
export interface Step {
  /** Which word, and how many of its letters are showing. */
  index: number;
  length: number;
  phase: Phase;
}

/** What follows `step`, and how long to wait before it happens. Pure, so the whole cycle can be read without a clock. */
export function nextStep(step: Step, words: readonly string[]): { step: Step; wait: number } {
  if (step.phase === "holding") return { step: { ...step, phase: "deleting" }, wait: HOLD_MS };
  if (step.phase === "deleting") {
    if (step.length > 0) return { step: { ...step, length: step.length - 1 }, wait: DELETE_MS };
    return { step: { index: (step.index + 1) % words.length, length: 0, phase: "typing" }, wait: GAP_MS };
  }
  const length = step.length + 1;
  return { step: { ...step, length, phase: length >= (words[step.index]?.length ?? 0) ? "holding" : "typing" }, wait: TYPE_MS };
}

/** "A, B and C": the words as a sentence, for a screen reader and for anything that reads the page without running it. */
export const wordList = (words: readonly string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

/**
 * The last word of the headline, typed out a letter at a time and replaced by the next. What is seen is drawn by the style sheet from
 * `data-text` (so the word is not text in the page, and is not announced or copied as it changes); the whole list is there once for
 * anyone who cannot see it, and the widest word is laid out invisibly so the line does not move as the word grows and shrinks. It
 * keeps still, on the first word, for a visitor who asked for less motion, and waits while the tab is out of sight.
 */
export function TypedWord({ words, still }: { words: readonly string[]; still: boolean }) {
  const [step, setStep] = useState<Step>({ index: 0, length: words[0]?.length ?? 0, phase: "holding" });
  const [seen, setSeen] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");

  useEffect(() => {
    const change = () => setSeen(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);

  useEffect(() => {
    if (still || !seen || words.length < 2) return;
    const { step: next, wait } = nextStep(step, words);
    const timer = window.setTimeout(() => setStep(next), wait);
    return () => window.clearTimeout(timer);
  }, [seen, step, still, words]);

  const longest = words.reduce((widest, word) => (word.length > widest.length ? word : widest), "");
  return (
    <>
      <span className="night-type" aria-hidden="true" data-longest={longest} data-still={still ? "" : undefined}>
        <span className="night-typed" data-text={(words[step.index] ?? "").slice(0, step.length)} />
      </span>
      <span className="sr-only">{wordList(words)}.</span>
    </>
  );
}
