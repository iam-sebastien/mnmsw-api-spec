import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Profiler } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RUN_STEPS } from "@/content/run";
import { PLAYBACK_MS, buildPlayback, clockAt, shownAt } from "@/lib/runPlayback";
import { RunBoard } from "./RunBoard";

const PLAYBACK = buildPlayback(RUN_STEPS);
const FRAME = 16;
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");

/** A matchMedia that answers the reduced-motion query with `reduce`, and lets a test flip it later. */
function motion(reduce: boolean) {
  let matches = reduce;
  let onChange: (() => void) | undefined;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({
      get matches() { return matches; },
      addEventListener: (_name: string, handler: () => void) => { onChange = handler; },
      removeEventListener: vi.fn(),
    })),
  });
  return (next: boolean) => { matches = next; act(() => onChange?.()); };
}

beforeEach(() => {
  vi.useFakeTimers();
  motion(false);
});

afterEach(() => {
  vi.useRealTimers();
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
});

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
/** Press the button, then let its first frame run: the playback's zero is that frame. */
const start = (name: RegExp | string = "Watch the run") => { fireEvent.click(screen.getByRole("button", { name })); advance(FRAME); };

const board = () => screen.getByRole("region", { name: "The run, as a departures board" });
const items = () => [...board().querySelectorAll("li")];
const pending = () => board().querySelectorAll("li.is-pending").length;
const clock = () => board().querySelector(".run-board__clock") as HTMLElement;
const line = () => (board().querySelector(".run-board__track > span") as HTMLElement).style.transform;

describe("RunBoard", () => {
  it("shows the whole board, every step with its time, and offers to play it back", () => {
    render(<RunBoard />);

    expect(items()).toHaveLength(RUN_STEPS.length);
    for (const [index, step] of RUN_STEPS.entries()) {
      expect(within(items()[index]).getByText(step.title)).toBeInTheDocument();
      expect(within(items()[index]).getByLabelText(step.time)).toBeInTheDocument();
      expect(within(items()[index]).getByRole("link")).toHaveAttribute("href", `#${step.id}`);
    }
    expect(pending()).toBe(0);
    expect(screen.getByRole("button", { name: "Watch the run" })).toBeInTheDocument();
    expect(board()).toHaveTextContent("1 hour 46 minutes, played in 12 seconds.");
    expect(clock()).toHaveAttribute("hidden");
    expect(items()[3].querySelector("a")).toHaveClass("is-refused");
    expect(items()[3]).toHaveTextContent("Refused");
  });

  it("keeps a word before a time (\"by 23:32\") out of the flaps, so every row's times and titles line up", () => {
    render(<RunBoard />);

    const rows = [...document.querySelectorAll(".run-board__time")];
    for (const time of rows) expect(time.querySelectorAll(".run-board__flap")).toHaveLength(5);
    const qualified = rows.filter((time) => time.querySelector(".run-board__by"));
    expect(qualified.map((time) => time.getAttribute("aria-label"))).toEqual(RUN_STEPS.map((step) => step.time).filter((time) => /^[a-z]+ \d/i.test(time)));
    expect(qualified).toHaveLength(1);
    expect(qualified[0]!.querySelector(".run-board__by")!.textContent).toBe("by");
    // The link still says the whole time to a screen reader.
    expect(screen.getByRole("link", { name: /by 23:32/ })).toBeInTheDocument();
  });

  it("has no control at all with reduced motion, and the board stays whole", () => {
    motion(true);
    render(<RunBoard />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(items()).toHaveLength(RUN_STEPS.length);
    expect(pending()).toBe(0);
  });

  it("starts with the merge alone, on the run's own clock", () => {
    render(<RunBoard />);
    start();

    expect(pending()).toBe(RUN_STEPS.length - 1);
    expect(items()[0]).toHaveClass("is-shown", "is-now");
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    expect(clock()).not.toHaveAttribute("hidden");
    expect(clock()).toHaveTextContent("23:06 UTC");
    expect(line()).toBe("scaleX(0)");
    expect(screen.getByRole("status")).toHaveTextContent("Playing the run.");
  });

  it("lights each step the moment the clock reaches it, and never before", () => {
    render(<RunBoard />);
    start();

    let lit = 1;
    for (let elapsed = 0; elapsed < PLAYBACK_MS; elapsed += FRAME) {
      const progress = elapsed / PLAYBACK_MS;
      const expected = shownAt(PLAYBACK, progress);
      expect(RUN_STEPS.length - pending(), `at ${elapsed} ms`).toBe(expected);
      expect(expected).toBeGreaterThanOrEqual(lit);
      lit = expected;
      advance(FRAME);
    }
  });

  it("moves the clock and the line, and picks out the step that just lit", () => {
    render(<RunBoard />);
    start();
    advance(PLAYBACK_MS / 2);

    expect(clock()).toHaveTextContent(`${clockAt(PLAYBACK, 0.5)} UTC`);
    expect(line()).toBe("scaleX(0.5)");
    const lit = shownAt(PLAYBACK, 0.5);
    expect(lit).toBeGreaterThan(1);
    expect(lit).toBeLessThan(RUN_STEPS.length);
    items().forEach((item, index) => {
      expect(item.classList.contains("is-pending"), RUN_STEPS[index].id).toBe(index >= lit);
      expect(item.classList.contains("is-now"), RUN_STEPS[index].id).toBe(index === lit - 1);
    });
  });

  it("ends with every step lit, the run's length said, and an offer to watch again", () => {
    render(<RunBoard />);
    start();
    advance(PLAYBACK_MS + 200);

    expect(pending()).toBe(0);
    expect(board().querySelectorAll("li.is-now")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Watch again" })).toBeInTheDocument();
    expect(clock()).toHaveTextContent("00:52 UTC");
    expect(line()).toBe("scaleX(1)");
    expect(board()).toHaveTextContent("Merge to a scanned staging: 1 hour 46 minutes.");
    expect(screen.getByRole("status")).toHaveTextContent("The run took 1 hour 46 minutes.");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts over from the merge when watched again", () => {
    render(<RunBoard />);
    start();
    advance(PLAYBACK_MS + 200);
    start("Watch again");

    expect(pending()).toBe(RUN_STEPS.length - 1);
    expect(clock()).toHaveTextContent("23:06 UTC");
    expect(line()).toBe("scaleX(0)");
    advance(PLAYBACK_MS + 200);
    expect(pending()).toBe(0);
  });

  it("puts the whole board back on Stop, and no frame is left running", () => {
    render(<RunBoard />);
    start();
    advance(4000);
    expect(pending()).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    expect(pending()).toBe(0);
    expect(screen.getByRole("button", { name: "Watch the run" })).toBeInTheDocument();
    expect(clock()).toHaveAttribute("hidden");
    expect(vi.getTimerCount()).toBe(0);
    advance(PLAYBACK_MS);
    expect(pending()).toBe(0);
  });

  it("stops its frames when the visitor leaves the page", () => {
    const { unmount } = render(<RunBoard />);
    start();
    advance(1000);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it("ends a playback in progress if reduced motion is turned on", () => {
    const set = motion(false);
    render(<RunBoard />);
    start();
    advance(2000);
    expect(pending()).toBeGreaterThan(0);

    set(true);

    expect(screen.queryByRole("button")).toBeNull();
    expect(pending()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("re-renders when a step lights, not on every frame", () => {
    let commits = 0;
    render(<Profiler id="board" onRender={() => { commits += 1; }}><RunBoard /></Profiler>);
    const before = commits;
    start();
    // One act per frame: inside a single act React would batch every update into one commit and hide a per-frame render.
    for (let elapsed = 0; elapsed < PLAYBACK_MS + 200; elapsed += FRAME) advance(FRAME);

    // Some 750 frames pass; the board changes at the start, once per new step and at the end.
    expect(commits - before).toBeLessThanOrEqual(RUN_STEPS.length + 3);
    expect(commits - before).toBeGreaterThanOrEqual(3);
  });
});
