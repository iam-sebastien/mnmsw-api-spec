import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE_MS, GAP_MS, HOLD_MS, TYPE_MS, TypedWord, nextStep, wordList, type Step } from "./TypedWord";

const WORDS = ["Cloud", "DevOps", "AI Infrastructure"] as const;
const shown = (container: HTMLElement) => (container.querySelector(".night-typed") as HTMLElement).dataset.text;
/** The clock moves in small steps, each with React given the chance to draw, as it is in a page: one timer sets the next. */
const tick = (ms: number) => { for (let spent = 0; spent < ms; spent += 5) act(() => { vi.advanceTimersByTime(5); }); };

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("nextStep", () => {
  it("holds a whole word, takes it away a letter at a time, pauses, then types the next one a letter at a time", () => {
    let step: Step = { index: 0, length: 5, phase: "holding" };
    const seen: string[] = [];
    const waits: number[] = [];
    for (let n = 0; n < 24; n += 1) {
      const next = nextStep(step, WORDS);
      step = next.step;
      waits.push(next.wait);
      seen.push(WORDS[step.index].slice(0, step.length));
    }
    expect(seen.slice(0, 13)).toEqual(["Cloud", "Clou", "Clo", "Cl", "C", "", "", "D", "De", "Dev", "DevO", "DevOp", "DevOps"]);
    expect(waits.slice(0, 13)).toEqual([HOLD_MS, DELETE_MS, DELETE_MS, DELETE_MS, DELETE_MS, DELETE_MS, GAP_MS, TYPE_MS, TYPE_MS, TYPE_MS, TYPE_MS, TYPE_MS, TYPE_MS]);
  });

  it("goes back to the first word after the last", () => {
    expect(nextStep({ index: 2, length: 0, phase: "deleting" }, WORDS).step).toEqual({ index: 0, length: 0, phase: "typing" });
  });
});

describe("wordList", () => {
  it("reads the words as a sentence", () => {
    expect(wordList(WORDS)).toBe("Cloud, DevOps and AI Infrastructure");
    expect(wordList(["DevOps"])).toBe("DevOps");
  });
});

describe("TypedWord", () => {
  it("starts on the first whole word, then types the words one after another and comes back round", () => {
    const { container } = render(<TypedWord words={WORDS} still={false} />);
    expect(shown(container)).toBe("Cloud");

    tick(HOLD_MS);
    expect(shown(container)).toBe("Cloud");
    tick(DELETE_MS * 5);
    expect(shown(container)).toBe("");
    tick(GAP_MS + TYPE_MS * 2);
    expect(shown(container)).toBe("De");
    tick(TYPE_MS * 4 + HOLD_MS);
    expect(shown(container)).toBe("DevOps");
    // Through "DevOps" and on to the longest word, then round to the first again.
    tick(DELETE_MS * 6 + GAP_MS + TYPE_MS * 17);
    expect(shown(container)).toBe("AI Infrastructure");
    tick(HOLD_MS + DELETE_MS * 17 + GAP_MS + TYPE_MS * 5);
    expect(shown(container)).toBe("Cloud");
  });

  it("reserves the room of the widest word, hides the moving word from a screen reader and gives it the whole list once", () => {
    const { container } = render(<TypedWord words={WORDS} still={false} />);

    const type = container.querySelector(".night-type") as HTMLElement;
    expect(type).toHaveAttribute("aria-hidden", "true");
    expect(type).toHaveAttribute("data-longest", "AI Infrastructure");
    expect(type).not.toHaveAttribute("data-still");
    expect(container.querySelector(".sr-only")).toHaveTextContent("Cloud, DevOps and AI Infrastructure.");
    // The word is drawn by the style sheet, so it is not text in the page.
    expect(container.textContent).toBe("Cloud, DevOps and AI Infrastructure.");
  });

  it("keeps still on the first word, with no cursor, when the visitor asked for less motion", () => {
    const { container } = render(<TypedWord words={WORDS} still />);

    tick(HOLD_MS * 5);
    expect(shown(container)).toBe("Cloud");
    expect(container.querySelector(".night-type")).toHaveAttribute("data-still");
  });

  it("waits while the tab is out of sight and carries on when it is back", () => {
    let visibility: DocumentVisibilityState = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    const { container } = render(<TypedWord words={WORDS} still={false} />);

    visibility = "hidden";
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    tick(HOLD_MS * 5);
    expect(shown(container)).toBe("Cloud");

    visibility = "visible";
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    tick(HOLD_MS + DELETE_MS * 5);
    expect(shown(container)).toBe("");
  });

  it("stops its timer when it leaves the page", () => {
    const { unmount } = render(<TypedWord words={WORDS} still={false} />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
