import { readFileSync } from "node:fs";
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RUN_STEPS } from "@/content/run";
import { PLAYBACK_MS, buildPlayback, clockAt, shownAt } from "@/lib/runPlayback";
import { REEL_HOLD_MS, RunReel } from "./RunReel";

const PLAYBACK = buildPlayback(RUN_STEPS);
const FRAME = 16;
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");

/** A matchMedia that answers the reduced-motion query with `reduce`. */
function motion(reduce: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({ matches: reduce, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  motion(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
});

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const steps = () => [...document.querySelectorAll(".night-reel__steps li")];
const pending = () => document.querySelectorAll(".night-reel__steps li.is-pending").length;
const clock = () => document.querySelector(".night-reel__clock") as HTMLElement;
const line = () => (document.querySelector(".night-reel__track > span") as HTMLElement).style.transform;

describe("RunReel", () => {
  it("lists every step of the run with its time and title, and flags the one the cluster refused", () => {
    render(<RunReel />);

    const list = screen.getByRole("list", { name: /The run, step by step: merge to a scanned staging in 1 hour 46 minutes/ });
    expect(within(list).getAllByRole("listitem")).toHaveLength(RUN_STEPS.length);
    for (const [index, step] of RUN_STEPS.entries()) {
      expect(within(steps()[index] as HTMLElement).getByText(step.time)).toBeInTheDocument();
      expect(within(steps()[index] as HTMLElement).getByText(step.title)).toBeInTheDocument();
    }
    const refused = RUN_STEPS.flatMap((step, index) => (step.refused ? [index] : []));
    expect(refused.length).toBeGreaterThan(0);
    for (const index of refused) {
      expect(steps()[index]).toHaveClass("is-refused");
      expect(within(steps()[index] as HTMLElement).getByText("Refused")).toBeInTheDocument();
    }
    expect(document.querySelectorAll(".night-reel__flag")).toHaveLength(refused.length);
  });

  it("starts at the merge, lights each step when the run's own clock reaches it, and shows the whole run by the end of the playback", () => {
    render(<RunReel />);
    advance(FRAME);

    expect(steps().filter((item) => !item.classList.contains("is-pending"))).toHaveLength(shownAt(PLAYBACK, 0));
    expect(pending()).toBe(RUN_STEPS.length - shownAt(PLAYBACK, 0));
    expect(clock()).toHaveTextContent(`${clockAt(PLAYBACK, 0)} UTC`);
    expect(line()).toBe("scaleX(0)");

    advance(PLAYBACK_MS / 2);
    const half = (PLAYBACK_MS / 2) / PLAYBACK_MS;
    expect(pending()).toBe(RUN_STEPS.length - shownAt(PLAYBACK, half));
    expect(steps()[shownAt(PLAYBACK, half) - 1]).toHaveClass("is-now");
    expect(clock()).toHaveTextContent(`${clockAt(PLAYBACK, half)} UTC`);

    advance(PLAYBACK_MS / 2);
    expect(pending()).toBe(0);
    expect(line()).toBe("scaleX(1)");
    expect(clock()).toHaveTextContent(`${clockAt(PLAYBACK, 1)} UTC`);
  });

  it("holds the finished run, then begins again from the merge, and keeps doing so", () => {
    render(<RunReel />);
    advance(FRAME);
    advance(PLAYBACK_MS);
    advance(REEL_HOLD_MS / 2);
    expect(pending()).toBe(0);

    advance(REEL_HOLD_MS / 2 + FRAME * 2);
    expect(pending()).toBe(RUN_STEPS.length - shownAt(PLAYBACK, 0));

    advance(PLAYBACK_MS + FRAME);
    expect(pending()).toBe(0);
  });

  it("stops its frames when it leaves the page", () => {
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    const { unmount } = render(<RunReel />);
    advance(FRAME * 3);

    unmount();

    expect(cancel).toHaveBeenCalled();
    advance(PLAYBACK_MS);
  });

  it("does not run while it is off screen, and starts again from the merge when it is back", () => {
    let notify: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { notify = callback; }
      observe() {}
      disconnect() {}
    });
    render(<RunReel />);
    advance(FRAME + PLAYBACK_MS / 2);
    const before = pending();
    expect(before).toBeLessThan(RUN_STEPS.length - shownAt(PLAYBACK, 0));

    act(() => notify?.([{ isIntersecting: false }]));
    advance(PLAYBACK_MS);
    expect(pending()).toBe(before);

    act(() => notify?.([{ isIntersecting: true }]));
    advance(FRAME);
    expect(pending()).toBe(RUN_STEPS.length - shownAt(PLAYBACK, 0));
  });

  it("with reduced motion stands still with every step lit, and asks for no frames", () => {
    motion(true);
    const frames = vi.spyOn(window, "requestAnimationFrame");
    render(<RunReel />);
    advance(PLAYBACK_MS + REEL_HOLD_MS);

    expect(frames).not.toHaveBeenCalled();
    expect(pending()).toBe(0);
    expect(document.querySelector(".is-now")).toBeNull();
    expect(clock()).toHaveTextContent(`${clockAt(PLAYBACK, 1)} UTC`);
    expect(line()).toBe("scaleX(1)");
  });

  it("names no time, step or figure of its own: every word in it is the run's", () => {
    const { container } = render(<RunReel />);

    const known = new Set<string>(RUN_STEPS.flatMap((step) => [step.time, step.title]));
    const shown = [...container.querySelectorAll(".night-reel__time, .night-reel__title")].map((node) => node.textContent ?? "");
    for (const text of shown) expect(known.has(text), text).toBe(true);
  });

  it("keeps every word at full strength whether or not its step has been reached: the unlit cue is the marker and the title's colour, never a fade", () => {
    // jsdom applies no stylesheet, so the contrast itself was measured in a real browser (CHANGELOG.md); what this keeps is its cause.
    const css = readFileSync("src/night/home.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1]!.trim(), body: m[2]! }));
    for (const { selector, body } of rules.filter((rule) => /night-reel/.test(rule.selector))) {
      expect(body, `${selector} fades the reel`).not.toMatch(/(^|[;\s])opacity\s*:/);
    }
    const unlit = rules.filter((rule) => /is-pending/.test(rule.selector)).map((rule) => rule.selector);
    expect(unlit.some((selector) => /night-reel__title/.test(selector))).toBe(true);
    expect(unlit.some((selector) => /night-reel__dot/.test(selector))).toBe(true);
  });
});
